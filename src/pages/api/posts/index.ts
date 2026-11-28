import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { authorizePostEditor } from '../../../features/auth/post-editor/authorize-post-editor';
import { jsonNoStore } from '../../../features/http/json-responses';
import { respondToPostWrite } from '../../../features/posts/post-write-response';
import type { PostListResponse } from '../../../features/posts/post-types';
import { insertPost, listPostSummaries } from '../../../features/posts/store/post-store';

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const access = await authorizePostEditor(context, 'read');
  if (access.kind === 'rejected') return access.response;
  const response: PostListResponse = { posts: await listPostSummaries(env.DB, { includePrivate: true }) };
  return jsonNoStore(response);
};

export const POST: APIRoute = async (context) => {
  const access = await authorizePostEditor(context, 'write');
  if (access.kind === 'rejected') return access.response;
  return respondToPostWrite(context.request, ({ submission }) => insertPost(env.DB, submission, access.source), 201);
};
