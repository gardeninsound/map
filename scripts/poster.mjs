/**
 * npm run poster: the whole island as a printable poster, drawn fresh from the map as it is now
 * (src/poster/, settings in src/poster/config.ts). Starts its own dev server. Writes to posters/ (gitignored):
 *   island-poster.png   full size, for print
 *   island-poster.jpg   under 10 MB (the Atlas of Design's upload limit), as sharp as fits
 * and public/overview/ground.avif, the bare island small, which the live /overview/ page shows zoomed out (commit that one).
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';

const OUT = 'posters';
const GROUND = 'public/overview/ground.avif';
const MAX_BYTES = 10_000_000;
mkdirSync(OUT, { recursive: true });
mkdirSync('public/overview', { recursive: true });

const server = await createServer({ server: { port: 5199 }, logLevel: 'warn' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, reducedMotion: 'reduce' });
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('response', (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()}: ${r.url()}`));
  await page.goto(new URL('poster/', server.resolvedUrls.local[0]).href);
  await page.waitForFunction(() => window.__poster, null, { timeout: 60_000 });
  const info = await page.evaluate(async () => {
    const { canvas, dpi, guesses, unplaced } = await window.__poster;
    return { dpi, guesses, unplaced, w: canvas.width, h: canvas.height };
  });
  const saved = page.waitForEvent('download', { timeout: 120_000 });
  await page.evaluate(async () => {
    const { canvas } = await window.__poster;
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('the browser could not save the poster');
    Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'poster.png' }).click();
  });
  const raw = await (await saved).path();
  const ground = await page.evaluate(async () => (await window.__poster).ground.toDataURL('image/png'));
  const open = () => sharp(raw, { limitInputPixels: false }).withMetadata({ density: info.dpi });

  // both files at once; for the small one, every size at once, then the biggest that fits
  const sizes = [[1, 85], [0.75, 85], [0.6, 85], [0.5, 85], [0.4, 80]];
  const [, , ...tries] = await Promise.all([
    sharp(Buffer.from(ground.split(',')[1], 'base64')).avif({ quality: 24, effort: 6 }).toFile(GROUND),
    open().png({ compressionLevel: 9 }).toFile(`${OUT}/island-poster.png`),
    ...sizes.map(async ([scale, quality]) => {
      const width = Math.round(info.w * scale);
      const data = await sharp(raw, { limitInputPixels: false }).resize({ width }).withMetadata({ density: Math.round(info.dpi * scale) })
        .jpeg({ quality, chromaSubsampling: '4:4:4' }).toBuffer();
      return { width, quality, data };
    }),
  ]);
  const small = tries.find((t) => t.data.length <= MAX_BYTES);
  if (small) writeFileSync(`${OUT}/island-poster.jpg`, small.data);
  const mb = (f) => `${(statSync(`${OUT}/${f}`).size / 1e6).toFixed(1)} MB`;
  console.log(`${OUT}/island-poster.png: ${info.w} × ${info.h}, ${mb('island-poster.png')} (${(info.w / info.dpi).toFixed(1)} × ${(info.h / info.dpi).toFixed(1)} in)`);
  if (small) console.log(`${OUT}/island-poster.jpg: ${small.width} wide, quality ${small.quality}, ${mb('island-poster.jpg')}`);
  console.log(`${GROUND} (commit it: /overview/ zoomed out): ${Math.round(statSync(GROUND).size / 1000)} KB`);
  if (info.guesses.length) console.log(`pins still guessed (content/places.csv): ${info.guesses.join(', ')}`);
  if (info.unplaced.length) console.log(`names with no room: ${info.unplaced.join(', ')}`);
  if (problems.length) {
    console.error(`page errors:\n  ${problems.join('\n  ')}`);
    process.exitCode = 1;
  }
  if (!small) throw new Error('no size fits under the limit');
} finally {
  await browser.close();
  await server.close();
}
