import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { authorizePostEditor } from '../../../../features/auth/post-editor/authorize-post-editor';
import { rejectUnlessSameOriginAdmin } from '../../../../features/auth/require-same-origin-admin';
import { jsonError, jsonNoStore } from '../../../../features/http/json-responses';
import type { PostResponse } from '../../../../features/posts/post-types';
import { respondToPostWrite } from '../../../../features/posts/post-write-response';
import { deletePost, findPostById, updatePost } from '../../../../features/posts/store/post-store';

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const access = await authorizePostEditor(context, 'read');
  if (access.kind === 'rejected') return access.response;
  const post = await findPostById(env.DB, context.params.id ?? '');
  if (!post) return jsonError(404, 'Post not found.');
  const response: PostResponse = { post };
  return jsonNoStore(response);
};

export const PATCH: APIRoute = async (context) => {
  const access = await authorizePostEditor(context, 'write');
  if (access.kind === 'rejected') return access.response;
  const postId = context.params.id ?? '';
  return respondToPostWrite(
    context.request,
    ({ submission, baseVersion }) => updatePost(env.DB, postId, submission, { source: access.source, baseVersion }),
    200,
  );
};

export const DELETE: APIRoute = async (context) => {
  const rejection = await rejectUnlessSameOriginAdmin(context);
  if (rejection) return rejection;
  const deleted = await deletePost(env.DB, context.params.id ?? '');
  return deleted ? jsonNoStore({ deleted: true }) : jsonError(404, 'Post not found.');
};
