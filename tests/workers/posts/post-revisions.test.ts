import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findPostRevision,
  findRevisionBefore,
  listLatestRevisionSources,
  listPostRevisions,
} from '../../../src/features/posts/revisions/store/post-revision-store';
import {
  deletePost,
  insertPost,
  PostVersionConflictError,
  updatePost,
} from '../../../src/features/posts/store/post-store';
import type { PostRevision } from '../../../src/features/posts/revisions/post-revision-types';
import { buildPostSubmission } from '../../support/post-fixtures';
import { deleteTestPosts } from '../support/database';

const FIXED_NOW = '2026-11-22T21:30:00.000Z';
const LATER = '2026-11-23T08:00:00.000Z';
const LATEST = '2026-11-24T09:15:00.000Z';

async function requireRevision(postId: string, revisionId: number | undefined): Promise<PostRevision> {
  const revision = await findPostRevision(env.DB, postId, revisionId ?? 0);
  if (!revision) throw new Error(`Revision ${String(revisionId)} should exist.`);
  return revision;
}

describe('post revisions', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(FIXED_NOW));
    await deleteTestPosts();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('records who created a post along with its content', async () => {
    const post = await insertPost(env.DB, buildPostSubmission({ tags: ['testing', 'drafts'] }), 'ai');

    const [revision] = await listPostRevisions(env.DB, post.id);

    expect(revision).toMatchObject({
      postId: post.id,
      source: 'ai',
      createdAt: FIXED_NOW,
      title: 'First post',
    });
    await expect(findPostRevision(env.DB, post.id, revision?.id ?? 0)).resolves.toMatchObject({
      path: 'testing/first-post',
      description: 'About the first post.',
      venue: null,
      tags: ['testing', 'drafts'],
      bodyMarkdown: '## Intro\n\nHello.',
      isPublic: true,
    });
  });

  it('records each edit with its source, newest first', async () => {
    const post = await insertPost(env.DB, buildPostSubmission(), 'web');
    vi.setSystemTime(new Date(LATER));
    await updatePost(env.DB, post.id, buildPostSubmission({ bodyMarkdown: 'AI rewrite.' }), {
      source: 'ai',
      baseVersion: null,
    });
    vi.setSystemTime(new Date(LATEST));
    await updatePost(env.DB, post.id, buildPostSubmission({ bodyMarkdown: 'Back by hand.' }), {
      source: 'web',
      baseVersion: null,
    });

    const revisions = await listPostRevisions(env.DB, post.id);

    expect(revisions.map(({ source, createdAt }) => ({ source, createdAt }))).toStrictEqual([
      { source: 'web', createdAt: LATEST },
      { source: 'ai', createdAt: LATER },
      { source: 'web', createdAt: FIXED_NOW },
    ]);
  });

  it('skips saves that change nothing', async () => {
    const post = await insertPost(env.DB, buildPostSubmission(), 'web');

    await updatePost(env.DB, post.id, buildPostSubmission(), { source: 'ai', baseVersion: null });

    await expect(listPostRevisions(env.DB, post.id)).resolves.toHaveLength(1);
  });

  it('records a visibility change even though it keeps the edit time', async () => {
    const post = await insertPost(env.DB, buildPostSubmission({ isPublic: false }), 'web');

    await updatePost(env.DB, post.id, buildPostSubmission({ isPublic: true }), { source: 'web', baseVersion: null });

    await expect(listPostRevisions(env.DB, post.id)).resolves.toHaveLength(2);
  });

  it('finds the revision before a given one', async () => {
    const post = await insertPost(env.DB, buildPostSubmission(), 'web');
    await updatePost(env.DB, post.id, buildPostSubmission({ title: 'Second' }), { source: 'ai', baseVersion: null });
    const [newest, oldest] = await listPostRevisions(env.DB, post.id);
    const newestRevision = await requireRevision(post.id, newest?.id);
    const oldestRevision = await requireRevision(post.id, oldest?.id);

    await expect(findRevisionBefore(env.DB, newestRevision)).resolves.toStrictEqual(oldestRevision);
    await expect(findRevisionBefore(env.DB, oldestRevision)).resolves.toBeNull();
  });

  it('does not show a revision under another post', async () => {
    const first = await insertPost(env.DB, buildPostSubmission({ path: 'testing/first' }), 'web');
    const second = await insertPost(env.DB, buildPostSubmission({ path: 'testing/second' }), 'web');
    const [firstRevision] = await listPostRevisions(env.DB, first.id);

    await expect(findPostRevision(env.DB, second.id, firstRevision?.id ?? 0)).resolves.toBeNull();
  });

  it('reports the source of the latest edit per post', async () => {
    const byHand = await insertPost(env.DB, buildPostSubmission({ path: 'testing/by-hand' }), 'web');
    const byAgent = await insertPost(env.DB, buildPostSubmission({ path: 'testing/by-agent' }), 'web');
    await updatePost(env.DB, byAgent.id, buildPostSubmission({ path: 'testing/by-agent', title: 'Agent' }), {
      source: 'ai',
      baseVersion: null,
    });

    const sources = await listLatestRevisionSources(env.DB);

    expect(sources.get(byHand.id)).toBe('web');
    expect(sources.get(byAgent.id)).toBe('ai');
  });

  it('drops the history along with a deleted post', async () => {
    const post = await insertPost(env.DB, buildPostSubmission(), 'web');

    await deletePost(env.DB, post.id);

    await expect(listPostRevisions(env.DB, post.id)).resolves.toStrictEqual([]);
  });

  describe('base version check', () => {
    it('saves when the base version is the current one', async () => {
      const post = await insertPost(env.DB, buildPostSubmission(), 'web');
      vi.setSystemTime(new Date(LATER));

      const saved = await updatePost(env.DB, post.id, buildPostSubmission({ title: 'Renamed' }), {
        source: 'ai',
        baseVersion: FIXED_NOW,
      });

      expect(saved?.updatedAt).toBe(LATER);
    });

    it('refuses to overwrite an edit made since the base version', async () => {
      const post = await insertPost(env.DB, buildPostSubmission(), 'web');
      vi.setSystemTime(new Date(LATER));
      await updatePost(env.DB, post.id, buildPostSubmission({ title: 'Edited on web' }), {
        source: 'web',
        baseVersion: FIXED_NOW,
      });

      await expect(
        updatePost(env.DB, post.id, buildPostSubmission({ title: 'Stale AI edit' }), {
          source: 'ai',
          baseVersion: FIXED_NOW,
        }),
      ).rejects.toBeInstanceOf(PostVersionConflictError);
      await expect(listPostRevisions(env.DB, post.id)).resolves.toHaveLength(2);
    });

    it('still reports a missing post as missing', async () => {
      await expect(
        updatePost(env.DB, 'missing', buildPostSubmission(), { source: 'ai', baseVersion: FIXED_NOW }),
      ).resolves.toBeNull();
    });
  });
});
