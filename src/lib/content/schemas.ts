import { z } from 'astro/zod';

export const CATEGORY_IDS = ['thong-bao', 'tin-tuc', 'giang-phap', 'khoa-tu', 'tu-thien'] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const MEDIA_IDS = ['temple', 'dalat', 'lotus', 'food'] as const;

export const postSchema = z.object({
  title: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  summary: z.string().min(1),
  sample: z.boolean().default(false),
  youtubeId: z
    .string()
    .regex(/^[\w-]{11}$/)
    .optional(),
  image: z.enum(MEDIA_IDS).optional(),
  registration: z.boolean().default(false),
});

export const kinhSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  order: z.number().int(),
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
  sample: z.boolean(),
  openingHours: z.array(z.object({ days: z.string(), hours: z.string() })).min(1),
});

export const menuSchema = z.object({
  sample: z.boolean(),
  groups: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        items: z
          .array(
            z.object({
              id: z.string(),
              name: z.string(),
              description: z.string(),
              price: z.number().int().positive(),
              available: z.boolean(),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});

export const lunarEventsSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    lunarMonth: z.number().int().min(1).max(12),
    lunarDay: z.number().int().min(1).max(30),
  }),
);

export const forumSeedSchema = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    body: z.string(),
    author: z.string(),
    createdAt: z.string().datetime({ offset: true }),
  }),
);

export const mediaManifestSchema = z.array(
  z.object({
    id: z.enum(MEDIA_IDS),
    alt: z.string().min(1),
    localPath: z.string().startsWith('/media/'),
    fallback: z.string().startsWith('/media/fallback/'),
    sourceUrl: z.string().url().nullable(),
    downloadUrl: z.string().url().optional(),
    author: z.string().min(1),
    license: z.string().min(1),
    licenseUrl: z.string().url().nullable(),
    retrievedAt: z.string().nullable(),
    usage: z.string(),
  }),
);
