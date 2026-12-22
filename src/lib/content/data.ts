import forumJson from '../../../content/forum.json';
import lunarJson from '../../../content/ram-le.json';
import siteJson from '../../../content/site.json';
import brandJson from '../../../content/uyen-lac-vien/brand.json';
import menuJson from '../../../content/uyen-lac-vien/menu.json';
import manifestJson from '../../../public/media/test-manifest.json';
import {
  brandSchema,
  forumSeedSchema,
  lunarEventsSchema,
  mediaManifestSchema,
  menuSchema,
  siteSchema,
} from './schemas';

// Parsing at import time makes a malformed JSON file fail the build, not the visitor.
export const site = siteSchema.parse(siteJson);
export const brand = brandSchema.parse(brandJson);
export const menu = menuSchema.parse(menuJson);
export const lunarEvents = lunarEventsSchema.parse(lunarJson);
export const forumSeed = forumSeedSchema.parse(forumJson);
export const media = mediaManifestSchema.parse(manifestJson);

export const mediaById = (id: string) => {
  const entry = media.find((item) => item.id === id);
  if (!entry) throw new Error(`Unknown media id: ${id}`);
  return entry;
};
