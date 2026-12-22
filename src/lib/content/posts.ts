import { getCollection, type CollectionEntry } from 'astro:content';
import type { CategoryId } from './schemas';

export type Post = CollectionEntry<'posts'>;

// Entry ids look like "tin-tuc/some-slug": the folder is the category.
export const categoryOf = (post: Post) => post.id.split('/')[0] as CategoryId;
export const postHref = (post: Post) => `/${post.id}`;

export async function getPosts(category?: CategoryId): Promise<Post[]> {
  const posts = await getCollection('posts');
  return posts
    .filter((post) => !category || categoryOf(post) === category)
    .sort((a, b) => b.data.date.localeCompare(a.data.date));
}
