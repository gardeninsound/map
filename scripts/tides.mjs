#!/usr/bin/env node
/**
 * `npm run tides [-- fromYear toYear]`: NOAA's official high/low tide predictions for Seattle
 * (station 9447130, Elliott Bay: the tide gauge for Alki), feet above MLLW, saved into
 * src/content/tidesData.json for the neon tide sign over the Alki bathhouse. Predictions are
 * published years ahead, so this runs once in a long while (the data's last tide is checked in
 * src/game/tides.test.ts). Times are UTC, as minutes since 1970.
 */
import { writeFileSync } from 'node:fs';

const STATION = '9447130';
const [from = 2026, to = 2028] = process.argv.slice(2).map(Number);
const out = [];
for (let y = from; y <= to; y++) {
  const url =
    'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&application=garden_in_sound' +
    `&begin_date=${y}0101&end_date=${y}1231&datum=MLLW&station=${STATION}&time_zone=gmt&units=english&interval=hilo&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`NOAA ${res.status} for ${y}`);
  const { predictions, error } = await res.json();
  if (!predictions) throw new Error(`NOAA: ${error?.message ?? 'no predictions'} for ${y}`);
  for (const p of predictions) {
    const minutes = Date.parse(p.t.replace(' ', 'T') + ':00Z') / 60000;
    // [minutes since 1970 UTC, height in hundredths of a foot, 1 = high / 0 = low]
    out.push([minutes, Math.round(Number(p.v) * 100), p.type === 'H' ? 1 : 0]);
  }
  console.log(`${y}: ${predictions.length} tides`);
}
const data = { station: STATION, name: 'Seattle, Elliott Bay', datum: 'MLLW', units: 'ft/100', source: 'NOAA CO-OPS predictions', tides: out };
writeFileSync('src/content/tidesData.json', JSON.stringify(data));
console.log(`${out.length} tides → src/content/tidesData.json`);
