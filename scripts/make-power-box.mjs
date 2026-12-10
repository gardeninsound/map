/**
 * npm run power-box [-- <id> …] — straightens each Power Box photo onto the same frame for the
 * time-lapse: the box face's four corners (boxFrames in src/content/powerBox.ts) are pulled onto
 * BOX_OUT.face with a perspective warp, so every version stands in the same place.
 * Reads the processed stills in public/art/fauntleroy-power-box/ (run `npm run images` first),
 * writes public/power-box/<id>.avif (commit those). Needs ImageMagick (`magick`).
 * Then the map's sheet of tiny faces (MAP_FACE): each frame's box face softened, shrunk to a few pixels and cut
 * to 3 colours (its main colour and one or two bold shapes, so it reads at that size), side by side →
 * public/power-box/map-faces.png.
 * --check also writes screenshots/power-box/sheet.jpg: every frame side by side, to spot a corner that's off.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { artFormat, artManifest } from '../src/content/artManifest.ts';
import { BOX_OUT, BOX_SET, MAP_FACE, boxFrames, boxFramePath } from '../src/content/powerBox.ts';

const args = process.argv.slice(2);
const check = args.includes('--check');
const only = args.filter((a) => !a.startsWith('--'));
const assets = artManifest[BOX_SET] ?? [];
mkdirSync('public/power-box', { recursive: true });

const { x, y, w, h } = BOX_OUT.face;
const to = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

for (const f of boxFrames) {
  if (only.length && !only.includes(f.id)) continue;
  const a = assets.find((s) => s.id === f.id);
  const src = `public/art/${BOX_SET}/${f.id}.${artFormat}`;
  if (!a || !existsSync(src)) {
    console.warn(`skip ${f.id}: ${a ? `no ${src}` : 'not in the manifest'}`);
    continue;
  }
  const pairs = f.face.map(([fx, fy], i) => `${(fx * a.w).toFixed(1)},${(fy * a.h).toFixed(1)} ${to[i][0]},${to[i][1]}`);
  execFileSync('magick', [
    src,
    '-virtual-pixel', 'edge',
    '-define', `distort:viewport=${BOX_OUT.w}x${BOX_OUT.h}+0+0`,
    '-distort', 'Perspective', pairs.join('  '),
    '+repage',
    '-quality', '50',
    `public/${boxFramePath(f.id)}`,
  ]);
  console.log(`${f.id} → public/${boxFramePath(f.id)}`);
}

// the map's tiny faces, from every frame there is (even when only some were remade)
const frames = boxFrames.map((f) => `public/${boxFramePath(f.id)}`);
if (frames.every(existsSync)) {
  execFileSync('magick', [
    ...frames.flatMap((f) => ['(', f, '-crop', `${w}x${h}+${x}+${y}`, '+repage', '-blur', '0x8', '-modulate', '105,180', '-filter', 'Box', '-resize', `${MAP_FACE.w}x${MAP_FACE.h}!`, '+dither', '-colors', '3', ')']),
    '+append', '-strip', `PNG8:public/${MAP_FACE.sheet}`,
  ]);
  console.log(`${frames.length} faces → public/${MAP_FACE.sheet}`);
}

if (check) {
  mkdirSync('screenshots/power-box', { recursive: true });
  const files = boxFrames.map((f) => `public/${boxFramePath(f.id)}`).filter(existsSync);
  execFileSync('magick', [
    'montage', ...files, '-tile', '9x', '-geometry', '225x300+2+2', '-fill', 'none', '-stroke', 'red',
    'screenshots/power-box/sheet.jpg',
  ]);
  console.log('screenshots/power-box/sheet.jpg');
}
