import { isValidPostPath } from '../../src/features/posts/post-path';

export const LOCAL_POSTS_DIRECTORY = '.posts';

export function localPostFilePath(postPath: string): string {
  if (!isValidPostPath(postPath)) throw new Error(`"${postPath}" is not a post path like category/slug.`);
  return `${LOCAL_POSTS_DIRECTORY}/${postPath}.md`;
}
