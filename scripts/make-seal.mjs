/**
 * node scripts/make-seal.mjs — bakes the Colman Pool seal's swim loop for the map. The source sheet
 * (data/source/seal-swim-spritesheet.png, 125 frames of 191×125, 2 MB) is far bigger than the map draws it,
 * so each frame is shrunk to SEAL (42×27, src/game/plugins/seal.ts) through a 3× step, its alpha cut to
 * on/off for a crisp pixel edge, and laid out 12 to a row → public/seal/seal-swim.png + seal-swim.json.
 * Needs ImageMagick (`magick`). Commit both.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const SRC = 'data/source/seal-swim-spritesheet';
const SEAL = { w: 42, h: 27 };
const sheet = JSON.parse(readFileSync(`${SRC}.json`, 'utf8'));
const tmp = 'screenshots/seal-frames';
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
mkdirSync('public/seal', { recursive: true });

// cut the source into frames, in order
execFileSync('magick', [`${SRC}.png`, '-crop', `${sheet.frameWidth}x${sheet.frameHeight}`, '+repage', `${tmp}/f-%03d.png`]);
const frames = Array.from({ length: sheet.frames }, (_, i) => `${tmp}/f-${String(i).padStart(3, '0')}.png`);
execFileSync('magick', [
  ...frames.flatMap((f) => ['(', f, '-resize', `${SEAL.w * 3}x${SEAL.h * 3}!`, '-resize', `${SEAL.w}x${SEAL.h}!`, '-channel', 'A', '-threshold', '43%', '+channel', ')']),
  '-background', 'none', '+append', `${tmp}/strip.png`,
]);
// 12 to a row
const cols = sheet.columns;
const rows = Math.ceil(sheet.frames / cols);
const rowFiles = Array.from({ length: rows }, (_, r) => {
  const file = `${tmp}/row-${r}.png`;
  const n = Math.min(cols, sheet.frames - r * cols);
  execFileSync('magick', [`${tmp}/strip.png`, '-crop', `${n * SEAL.w}x${SEAL.h}+${r * cols * SEAL.w}+0`, '+repage', '-background', 'none', '-extent', `${cols * SEAL.w}x${SEAL.h}`, file]);
  return file;
});
execFileSync('magick', [...rowFiles, '-background', 'none', '-append', '-strip', '+dither', '-colors', '48', 'PNG8:public/seal/seal-swim.png']);
writeFileSync('public/seal/seal-swim.json', JSON.stringify({ ...sheet, frameWidth: SEAL.w, frameHeight: SEAL.h }, null, 1) + '\n');
rmSync(tmp, { recursive: true, force: true });
console.log(`${sheet.frames} frames → public/seal/seal-swim.png (${SEAL.w}×${SEAL.h} each)`);
