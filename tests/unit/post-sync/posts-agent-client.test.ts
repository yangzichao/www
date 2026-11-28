import { describe, expect, it, vi } from 'vitest';
import { createPostsAgentClient } from '../../../tooling/post-sync/posts-agent-client';
import { buildPost, buildPostSubmission, buildPostSummary } from '../../support/post-fixtures';

const CONFIG = { apiOrigin: 'https://site.test', agentToken: 'agent-token' };

function stubApi(respond: (url: string, init: RequestInit) => Response) {
  const calls: { url: string; method: string; headers: unknown; body: unknown }[] = [];
  const fetchFromApi = vi.fn<typeof fetch>((input, init = {}) => {
    const url = input instanceof Request ? input.url : input.toString();
    calls.push({
      url,
      method: init.method ?? 'GET',
      headers: init.headers,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    return Promise.resolve(respond(url, init));
  });
  return { client: createPostsAgentClient(CONFIG, fetchFromApi), calls };
}

describe('posts agent client', () => {
  it('lists posts with the bearer token', async () => {
    const { client, calls } = stubApi(() => Response.json({ posts: [buildPostSummary()] }));

    await expect(client.listPosts()).resolves.toStrictEqual([buildPostSummary()]);
    expect(calls).toStrictEqual([
      {
        url: 'https://site.test/api/posts',
        method: 'GET',
        headers: { authorization: 'Bearer agent-token' },
        body: undefined,
      },
    ]);
  });

  it('reads one post by its encoded id', async () => {
    const { client, calls } = stubApi(() => Response.json({ post: buildPost({ id: 'a b' }) }));

    await expect(client.getPost('a b')).resolves.toMatchObject({ id: 'a b' });
    expect(calls[0]?.url).toBe('https://site.test/api/posts/a%20b');
  });

  it('creates and updates with JSON bodies', async () => {
    const { client, calls } = stubApi(() => Response.json({ post: buildPost() }));

    await client.createPost(buildPostSubmission());
    await client.updatePost('post-1', buildPostSubmission(), '2026-11-22T21:30:00.000Z');

    expect(calls.map(({ method, url, headers }) => ({ method, url, headers }))).toStrictEqual([
      {
        method: 'POST',
        url: 'https://site.test/api/posts',
        headers: { authorization: 'Bearer agent-token', 'content-type': 'application/json' },
      },
      {
        method: 'PATCH',
        url: 'https://site.test/api/posts/post-1',
        headers: { authorization: 'Bearer agent-token', 'content-type': 'application/json' },
      },
    ]);
    expect(calls[1]?.body).toStrictEqual({ ...buildPostSubmission(), baseVersion: '2026-11-22T21:30:00.000Z' });
  });

  it('surfaces the API error message', async () => {
    const { client } = stubApi(() => Response.json({ error: 'Agent token rejected.' }, { status: 401 }));

    await expect(client.listPosts()).rejects.toThrow('Agent token rejected.');
  });

  it('falls back to the status when the error body is not JSON', async () => {
    const { client } = stubApi(() => new Response('nope', { status: 502 }));

    await expect(client.listPosts()).rejects.toThrow('The posts API answered 502.');
  });
});
