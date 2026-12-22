import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { kinhSchema, pageSchema, postSchema } from './lib/content/schemas';

const markdown = (base: string) => glob({ pattern: '**/*.md', base });

export const collections = {
  posts: defineCollection({ loader: markdown('./content/posts'), schema: postSchema }),
  kinh: defineCollection({ loader: markdown('./content/kinh'), schema: kinhSchema }),
  pages: defineCollection({ loader: markdown('./content/pages'), schema: pageSchema }),
};
