import siteJson from '../../../content/site.json';
import brandJson from '../../../content/uyen-lac-vien/brand.json';
import manifestJson from '../../../public/media/test-manifest.json';
import { brandSchema, mediaManifestSchema, siteSchema } from './schemas';

// Parsing at import time makes a malformed JSON file fail loudly instead of rendering garbage.
export const siteDefaults = siteSchema.parse(siteJson);
export const brandDefaults = brandSchema.parse(brandJson);
export const media = mediaManifestSchema.parse(manifestJson);

export const mediaById = (id: string) => media.find((item) => item.id === id);
