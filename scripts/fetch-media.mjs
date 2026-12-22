// Downloads the licensed test photos listed in public/media/test-manifest.json.
// Safe to run offline: a failed download keeps the SVG fallback and never fails the build.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = fileURLToPath(new URL('../public', import.meta.url));
const manifestPath = join(publicDir, 'media/test-manifest.json');
const MAX_BYTES = 2 * 1024 * 1024;
const force = process.argv.includes('--force');

const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

for (const entry of manifest) {
  if (!entry.downloadUrl) continue;
  const target = join(publicDir, entry.localPath);
  if (!force && existsSync(target)) {
    console.log(`skip  ${entry.id} (already downloaded)`);
    continue;
  }
  try {
    const response = await fetch(entry.downloadUrl, {
      headers: { 'User-Agent': 'generic-media-fetch/1.0' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (!response.headers.get('content-type')?.startsWith('image/'))
      throw new Error('not an image');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_BYTES) throw new Error('larger than 2MB');
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
    entry.retrievedAt = new Date().toISOString().slice(0, 10);
    console.log(`ok    ${entry.id} (${Math.round(bytes.length / 1024)} KB)`);
  } catch (error) {
    console.warn(`fail  ${entry.id}: ${error.message} — fallback ${entry.fallback}`);
  }
}

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
