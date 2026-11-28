import { postVersion } from '../../src/features/posts/post-version';
import type { Post, PostSubmission } from '../../src/features/posts/post-types';
import type { RenderedPost } from '../../src/features/posts/rendering/render-post-markdown';
import { parseLocalPost, serializeLocalPost, type LocalPost } from './local-post-file';
import { localPostFilePath } from './local-post-location';
import type { PostsAgentClient } from './posts-agent-client';

export interface PostSyncWorkspace {
  readFile(relativePath: string): Promise<string | null>;
  writeFile(relativePath: string, content: string): Promise<void>;
  removeFile(relativePath: string): Promise<void>;
}

export interface PostSyncDependencies {
  client: PostsAgentClient;
  workspace: PostSyncWorkspace;
  renderMarkdown: (markdown: string) => Promise<RenderedPost>;
}

function toLocalPost(post: Post): LocalPost {
  return {
    id: post.id,
    version: postVersion(post),
    path: post.path,
    title: post.title,
    description: post.description,
    venue: post.venue,
    tags: post.tags,
    isPublic: post.isPublic,
    bodyMarkdown: post.bodyMarkdown,
  };
}

async function writeLocalPost(workspace: PostSyncWorkspace, post: Post): Promise<string> {
  const filePath = localPostFilePath(post.path);
  await workspace.writeFile(filePath, serializeLocalPost(toLocalPost(post)));
  return filePath;
}

export async function listRemotePosts({ client }: Pick<PostSyncDependencies, 'client'>): Promise<string[]> {
  const posts = await client.listPosts();
  return posts.map((post) => `${post.path}\t${post.isPublic ? 'public' : 'private'}\t${post.title}`);
}

export async function pullPost(
  { client, workspace }: Pick<PostSyncDependencies, 'client' | 'workspace'>,
  postPath: string,
  overwrite: boolean,
): Promise<string> {
  const filePath = localPostFilePath(postPath);
  if (!overwrite && (await workspace.readFile(filePath)) !== null)
    throw new Error(`${filePath} already exists. Push it first, or pull with --force to replace it.`);
  const summary = (await client.listPosts()).find((post) => post.path === postPath);
  if (!summary) throw new Error(`No post has the path ${postPath}.`);
  return writeLocalPost(workspace, await client.getPost(summary.id));
}

async function buildSubmission(
  localPost: LocalPost,
  renderMarkdown: PostSyncDependencies['renderMarkdown'],
): Promise<PostSubmission> {
  const rendered = await renderMarkdown(localPost.bodyMarkdown);
  return {
    path: localPost.path,
    title: localPost.title,
    description: localPost.description,
    venue: localPost.venue,
    tags: localPost.tags,
    bodyMarkdown: localPost.bodyMarkdown,
    bodyHtml: rendered.html,
    headings: rendered.headings,
    isPublic: localPost.isPublic,
  };
}

async function sendLocalPost(client: PostsAgentClient, localPost: LocalPost, submission: PostSubmission) {
  if (localPost.id === null) return client.createPost(submission);
  if (localPost.version === null) throw new Error('"version" is missing. Pull the post again before pushing.');
  return client.updatePost(localPost.id, submission, localPost.version);
}

export async function pushPost(
  { client, workspace, renderMarkdown }: PostSyncDependencies,
  postPath: string,
): Promise<string> {
  const filePath = localPostFilePath(postPath);
  const text = await workspace.readFile(filePath);
  if (text === null) throw new Error(`${filePath} does not exist. Pull the post or create the file first.`);
  const localPost = parseLocalPost(text, postPath);
  const saved = await sendLocalPost(client, localPost, await buildSubmission(localPost, renderMarkdown));
  const savedFilePath = await writeLocalPost(workspace, saved);
  if (savedFilePath !== filePath) await workspace.removeFile(filePath);
  return savedFilePath;
}
