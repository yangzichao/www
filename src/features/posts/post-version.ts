import type { PostSummary } from './post-types';

export function postVersion(post: Pick<PostSummary, 'createdAt' | 'updatedAt'>): string {
  return post.updatedAt ?? post.createdAt;
}
