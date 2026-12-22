// Downloads the photos listed in public/media/test-manifest.json into their cachePath.
// Converted to WebP with sharp (development machine only). Never part of the build. A failed download is reported and leaves the SVG fallback in charge.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const publicDir = fileURLToPath(new URL('../public', import.meta.url));
const manifest = JSON.parse(await readFile(join(publicDir, 'media/test-manifest.json'), 'utf8'));
const MAX_BYTES = 2 * 1024 * 1024;
const force = process.argv.includes('--force');

async function download(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'generic-media-fetch/1.0' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (!response.headers.get('content-type')?.startsWith('image/')) throw new Error('not an image');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error('larger than 2MB');
  // Keep the disk small: at most 1600px, WebP.
  return sharp(bytes)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
}

for (const { id, cachePath, imageUrls, fallback } of manifest) {
  if (!cachePath || imageUrls.length === 0) continue;
  const target = join(publicDir, cachePath);
  if (!force && existsSync(target)) {
    console.log(`skip  ${id} (already downloaded)`);
    continue;
  }
  let done = false;
  for (const url of imageUrls) {
    try {
      const bytes = await download(url);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, bytes);
      console.log(`ok    ${id} (${Math.round(bytes.length / 1024)} KB)`);
      done = true;
      break;
    } catch (error) {
      console.warn(`fail  ${id}: ${error.message}`);
    }
  }
  if (!done) console.warn(`      ${id} will use ${fallback}`);
}
