import { z } from 'astro/zod';

export const CATEGORY_IDS = ['thong-bao', 'tin-tuc', 'giang-phap', 'khoa-tu', 'tu-thien'] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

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

export const COURSE_STATUS = {
  open: 'Đang mở đăng ký',
  closed: 'Chưa mở đăng ký',
  ended: 'Đã kết thúc',
} as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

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
  pinned: z.boolean().default(false),
  // giang-phap
  speaker: z.string().optional(),
  topic: z.string().optional(),
  // khoa-tu
  status: z.enum(['open', 'closed', 'ended']).optional(),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  // khoa-tu, tu-thien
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
              image: z.enum(MEDIA_IDS).optional(),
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
    featured: z.boolean(),
    description: z.string(),
  }),
);

const forumEntry = {
  id: z.string(),
  authorId: z.string(),
  author: z.string(),
  body: z.string().min(1),
  createdAt: z.string().datetime({ offset: true }),
  status: z.enum(['approved', 'pending', 'reported']),
  reporters: z.array(z.string()),
};

export const forumSeedSchema = z.object({
  topics: z.array(z.object({ ...forumEntry, title: z.string().min(1) })),
  comments: z.array(z.object({ ...forumEntry, topicId: z.string() })),
  drafts: z.array(
    z.object({
      id: z.string(),
      authorId: z.string(),
      title: z.string(),
      body: z.string(),
      link: z.string(),
      status: z.enum(['draft', 'pending', 'published', 'rejected', 'hidden']),
      reason: z.string(),
    }),
  ),
  submissions: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(['contact', 'registration']),
      name: z.string(),
      phone: z.string(),
      message: z.string(),
      createdAt: z.string(),
    }),
  ),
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
  }),
);
