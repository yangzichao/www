import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PostListResponse, PostResponse } from '../../../src/features/posts/post-types';
import { listPostRevisions } from '../../../src/features/posts/revisions/store/post-revision-store';
import { findPostById, insertPost } from '../../../src/features/posts/store/post-store';
import { DELETE as deleteRoute, GET as getRoute, PATCH as patchRoute } from '../../../src/pages/api/posts/[id]/index';
import { GET as listRoute, POST as postRoute } from '../../../src/pages/api/posts/index';
import { buildPostSubmission } from '../../support/post-fixtures';
import { TEST_POSTS_AGENT_TOKEN } from '../../support/test-secrets';
import { callRoute } from '../support/api-context';
import { deleteTestPosts, resetDatabase, signInAdmin } from '../support/database';

const FIXED_NOW = '2026-11-22T21:30:00.000Z';
const LATER = '2026-11-23T08:00:00.000Z';
const AGENT_HEADERS = { authorization: `Bearer ${TEST_POSTS_AGENT_TOKEN}` };
const WRONG_AGENT_HEADERS = { authorization: 'Bearer not-the-token' };

async function sourcesOf(postId: string) {
  return (await listPostRevisions(env.DB, postId)).map((revision) => revision.source);
}

describe('posts API for the AI agent', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(FIXED_NOW));
    await resetDatabase();
    await deleteTestPosts();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates a post with the token and records it as an AI revision', async () => {
    const { response } = await callRoute(postRoute, {
      method: 'POST',
      path: '/api/posts',
      body: buildPostSubmission(),
      sameOrigin: false,
      headers: AGENT_HEADERS,
    });
    const { post } = await response.json<PostResponse>();

    expect(response.status).toBe(201);
    await expect(sourcesOf(post.id)).resolves.toStrictEqual(['ai']);
  });

  it('records an edit through the admin session as a web revision', async () => {
    const original = await insertPost(env.DB, buildPostSubmission(), 'ai');

    const { response } = await callRoute(patchRoute, {
      method: 'PATCH',
      path: `/api/posts/${original.id}`,
      params: { id: original.id },
      body: buildPostSubmission({ title: 'By hand' }),
      cookies: await signInAdmin(),
    });

    expect(response.status).toBe(200);
    await expect(sourcesOf(original.id)).resolves.toStrictEqual(['web', 'ai']);
  });

  it('records an edit through the token as an AI revision', async () => {
    const original = await insertPost(env.DB, buildPostSubmission(), 'web');
    vi.setSystemTime(new Date(LATER));

    const { response } = await callRoute(patchRoute, {
      method: 'PATCH',
      path: `/api/posts/${original.id}`,
      params: { id: original.id },
      body: { ...buildPostSubmission({ bodyMarkdown: 'Rewritten.' }), baseVersion: FIXED_NOW },
      sameOrigin: false,
      headers: AGENT_HEADERS,
    });
    const { post } = await response.json<PostResponse>();

    expect(response.status).toBe(200);
    expect(post.updatedAt).toBe(LATER);
    await expect(sourcesOf(original.id)).resolves.toStrictEqual(['ai', 'web']);
  });

  it('answers 409 when the post changed after the base version', async () => {
    const original = await insertPost(env.DB, buildPostSubmission(), 'web');

    const { response } = await callRoute(patchRoute, {
      method: 'PATCH',
      path: `/api/posts/${original.id}`,
      params: { id: original.id },
      body: { ...buildPostSubmission({ title: 'Stale' }), baseVersion: '2026-01-01T00:00:00.000Z' },
      headers: AGENT_HEADERS,
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toStrictEqual({
      error: 'This post changed somewhere else since you opened it. Reload to get the latest version, then save again.',
    });
    await expect(findPostById(env.DB, original.id)).resolves.toStrictEqual(original);
  });

  it('ignores a base version that is not a string', async () => {
    const original = await insertPost(env.DB, buildPostSubmission(), 'web');

    const { response } = await callRoute(patchRoute, {
      method: 'PATCH',
      path: `/api/posts/${original.id}`,
      params: { id: original.id },
      body: { ...buildPostSubmission({ title: 'Renamed' }), baseVersion: 42 },
      headers: AGENT_HEADERS,
    });

    expect(response.status).toBe(200);
  });

  it('lists every post, private ones included, for the token', async () => {
    const hidden = await insertPost(env.DB, buildPostSubmission({ isPublic: false }), 'web');

    const { response } = await callRoute(listRoute, { path: '/api/posts', headers: AGENT_HEADERS });
    const { posts } = await response.json<PostListResponse>();

    expect(response.status).toBe(200);
    expect(posts).toContainEqual(expect.objectContaining({ id: hidden.id, isPublic: false }));
  });

  it('reads one post with its markdown for the token', async () => {
    const original = await insertPost(env.DB, buildPostSubmission(), 'web');

    const { response } = await callRoute(getRoute, {
      path: `/api/posts/${original.id}`,
      params: { id: original.id },
      headers: AGENT_HEADERS,
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ post: original });
  });

  it('reads one post for the admin session too', async () => {
    const original = await insertPost(env.DB, buildPostSubmission(), 'web');

    const { response } = await callRoute(getRoute, {
      path: `/api/posts/${original.id}`,
      params: { id: original.id },
      sameOrigin: false,
      cookies: await signInAdmin(),
    });

    expect(response.status).toBe(200);
  });

  it.each([{ postId: 'missing' }, { postId: undefined }])('404s reading $postId', async ({ postId }) => {
    const { response } = await callRoute(getRoute, {
      path: `/api/posts/${postId ?? ''}`,
      ...(postId === undefined ? {} : { params: { id: postId } }),
      headers: AGENT_HEADERS,
    });

    expect(response.status).toBe(404);
  });

  it.each([
    { name: 'a wrong token', headers: WRONG_AGENT_HEADERS },
    { name: 'a non-bearer header', headers: { authorization: `Basic ${TEST_POSTS_AGENT_TOKEN}` } },
  ])('rejects $name with 401 even alongside an admin session', async ({ headers }) => {
    const { response } = await callRoute(listRoute, {
      path: '/api/posts',
      headers,
      cookies: await signInAdmin(),
    });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toStrictEqual({ error: 'Agent token rejected.' });
  });

  it('refuses to list posts without the token or a session', async () => {
    const { response } = await callRoute(listRoute, { path: '/api/posts' });

    expect(response.status).toBe(401);
  });

  it('keeps delete for the web admin only', async () => {
    const original = await insertPost(env.DB, buildPostSubmission(), 'web');

    const { response } = await callRoute(deleteRoute, {
      method: 'DELETE',
      path: `/api/posts/${original.id}`,
      params: { id: original.id },
      sameOrigin: false,
      headers: AGENT_HEADERS,
    });

    expect(response.status).toBe(403);
    await expect(findPostById(env.DB, original.id)).resolves.not.toBeNull();
  });
});
