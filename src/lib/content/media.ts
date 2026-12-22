import { existsSync } from 'node:fs';
import { join } from 'node:path';

interface Sources {
  cachePath: string | null;
  imageUrls: string[];
  fallback: string;
}

const localFile = (path: string) => existsSync(join(process.cwd(), 'public', path));

/**
 * Build-time list of URLs to try, best first: the downloaded copy when there is one, then the
 * remote references, then the SVG that always exists. No network access happens here.
 */
export function imageSources(entry: Sources, exists = localFile): string[] {
  const cached = entry.cachePath && exists(entry.cachePath) ? [entry.cachePath] : [];
  return [...new Set([...cached, ...entry.imageUrls, entry.fallback])];
}
