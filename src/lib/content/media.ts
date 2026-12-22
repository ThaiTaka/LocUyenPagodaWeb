import { existsSync } from 'node:fs';
import { join } from 'node:path';

interface Sources {
  source_type: string;
  cachePath: string | null;
  imageUrls: string[];
  fallback: string;
}

// The built server serves dist/client; development serves public/.
const localFile = (path: string) =>
  ['dist/client', 'public'].some((root) => existsSync(join(process.cwd(), root, path)));

/**
 * URLs to try, best first: the downloaded copy, the remote references, then the SVG that always
 * exists. A public (indexable) site never shows unlicensed reference photos.
 */
export function imageSources(entry: Sources, publicSite = false, exists = localFile): string[] {
  if (publicSite && entry.source_type.endsWith('-ref')) return [entry.fallback];
  const cached = entry.cachePath && exists(entry.cachePath) ? [entry.cachePath] : [];
  return [...new Set([...cached, ...entry.imageUrls, entry.fallback])];
}
