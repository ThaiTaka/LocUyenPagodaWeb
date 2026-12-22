import { z } from 'astro/zod';

export const MEDIA_IDS = [
  'gate',
  'hall',
  'altar',
  'quanam',
  'temple',
  'dalat',
  'lotus',
  'noodles',
  'rolls',
  'food',
  'soup',
  'drink',
  'space',
] as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// Frontmatter of the seed files under content/ (checked by the tests).
export const postSchema = z.object({
  title: z.string().min(1),
  date: isoDate,
  summary: z.string().min(1),
  sample: z.boolean().default(false),
  youtubeId: z
    .string()
    .regex(/^[\w-]{11}$/)
    .optional(),
  image: z.enum(MEDIA_IDS).optional(),
  registration: z.boolean().default(false),
  capacity: z.number().int().positive().optional(),
  pinned: z.boolean().default(false),
  speaker: z.string().optional(),
  topic: z.string().optional(),
  status: z.enum(['open', 'closed', 'ended']).optional(),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  location: z.string().optional(),
  gifts: z.number().int().positive().optional(),
});

export const kinhSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  order: z.number().int(),
  duration: z.number().int().positive(), // reading time in minutes
});

export const pageSchema = z.object({ title: z.string().min(1) });

export const siteSchema = z.object({
  name: z.string(),
  city: z.string(),
  tagline: z.string(),
  greeting: z.string(),
  responsible: z.string(),
  address: z.string(),
  phone: z.string().regex(/^0\d{9}$/),
  email: z.string().email(),
  audio: z.object({
    tracks: z
      .array(z.object({ id: z.string(), name: z.string(), src: z.string().nullable() }))
      .length(2),
  }),
});

export const brandSchema = z.object({
  name: z.string(),
  subtitle: z.string(),
  slogan: z.string(),
  description: z.string(),
  space: z.string(),
  sample: z.boolean(),
  openingHours: z
    .array(
      z.object({
        when: z.enum(['weekday', 'weekend', 'lunar']),
        days: z.string(),
        open: z.string(),
        close: z.string(),
      }),
    )
    .min(1),
});

export const mediaManifestSchema = z.array(
  z.object({
    id: z.enum(MEDIA_IDS),
    alt: z.string().min(1),
    source_type: z.enum(['google-ref', 'facebook-ref', 'commons-licensed', 'local-fallback']),
    imageUrls: z.array(z.string().url()),
    cachePath: z.string().startsWith('/media/').nullable(),
    fallback: z.string().startsWith('/media/fallback/'),
    sourceUrl: z.string().url().nullable(),
    author: z.string().min(1),
    license: z.string().min(1),
    licenseUrl: z.string().url().nullable(),
    retrievedAt: z.string().nullable(),
    usage: z.string(),
    requires_license_review: z.boolean(),
  }),
);
