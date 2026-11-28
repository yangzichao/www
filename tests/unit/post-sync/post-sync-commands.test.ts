import { describe, expect, it, vi } from 'vitest';
import type { Post } from '../../../src/features/posts/post-types';
import { serializeLocalPost } from '../../../tooling/post-sync/local-post-file';
import {
  listRemotePosts,
  pullPost,
  pushPost,
  type PostSyncWorkspace,
} from '../../../tooling/post-sync/post-sync-commands';
import type { PostsAgentClient } from '../../../tooling/post-sync/posts-agent-client';
import { buildPost, buildPostSummary } from '../../support/post-fixtures';

const EDITED_AT = '2026-11-23T08:00:00.000Z';

function createMemoryWorkspace(initialFiles: Record<string, string> = {}) {
  const files = new Map(Object.entries(initialFiles));
  const workspace: PostSyncWorkspace = {
    readFile: (relativePath) => Promise.resolve(files.get(relativePath) ?? null),
    writeFile: (relativePath, content) => {
      files.set(relativePath, content);
      return Promise.resolve();
    },
    removeFile: (relativePath) => {
      files.delete(relativePath);
      return Promise.resolve();
    },
  };
  return { workspace, files };
}

function createFakeClient(remotePost: Post) {
  const createPost = vi.fn<PostsAgentClient['createPost']>((submission) =>
    Promise.resolve(buildPost({ ...submission, id: 'created', updatedAt: null })),
  );
  const updatePost = vi.fn<PostsAgentClient['updatePost']>((postId, submission) =>
    Promise.resolve(buildPost({ ...submission, id: postId, updatedAt: EDITED_AT })),
  );
  const client: PostsAgentClient = {
    listPosts: () => Promise.resolve([buildPostSummary({ id: 'other', path: 'physics/other' }), remotePost]),
    getPost: () => Promise.resolve(remotePost),
    createPost,
    updatePost,
  };
  return { client, createPost, updatePost };
}

function renderMarkdown(markdown: string) {
  return Promise.resolve({ html: `<p>${markdown}</p>`, headings: [] });
}

const LOCAL_FILE = '.posts/physics/first-post.md';

function localFileFor(post: Post, overrides: Partial<Post> = {}): string {
  const edited = { ...post, ...overrides };
  return serializeLocalPost({
    id: edited.id,
    version: edited.updatedAt ?? edited.createdAt,
    path: edited.path,
    title: edited.title,
    description: edited.description,
    venue: edited.venue,
    tags: edited.tags,
    isPublic: edited.isPublic,
    bodyMarkdown: edited.bodyMarkdown,
  });
}

describe('post sync commands', () => {
  it('lists remote posts one per line', async () => {
    const { client } = createFakeClient(buildPost({ isPublic: false }));

    await expect(listRemotePosts({ client })).resolves.toStrictEqual([
      'physics/other\tpublic\tFirst post',
      'physics/first-post\tprivate\tFirst post',
    ]);
  });

  it('pulls a post into .posts with its version', async () => {
    const remotePost = buildPost();
    const { workspace, files } = createMemoryWorkspace();

    await expect(
      pullPost({ client: createFakeClient(remotePost).client, workspace }, 'physics/first-post', false),
    ).resolves.toBe(LOCAL_FILE);
    expect(files.get(LOCAL_FILE)).toBe(localFileFor(remotePost));
  });

  it('refuses to pull over a local file unless forced', async () => {
    const remotePost = buildPost();
    const { workspace, files } = createMemoryWorkspace({ [LOCAL_FILE]: 'unpushed work' });
    const { client } = createFakeClient(remotePost);

    await expect(pullPost({ client, workspace }, 'physics/first-post', false)).rejects.toThrow(
      `${LOCAL_FILE} already exists. Push it first, or pull with --force to replace it.`,
    );

    await pullPost({ client, workspace }, 'physics/first-post', true);

    expect(files.get(LOCAL_FILE)).toBe(localFileFor(remotePost));
  });

  it('explains a path with no post', async () => {
    const { workspace } = createMemoryWorkspace();

    await expect(
      pullPost({ client: createFakeClient(buildPost()).client, workspace }, 'physics/missing', false),
    ).rejects.toThrow('No post has the path physics/missing.');
  });

  it('pushes an edit based on the pulled version and stores the new one', async () => {
    const remotePost = buildPost();
    const { client, updatePost } = createFakeClient(remotePost);
    const { workspace, files } = createMemoryWorkspace({
      [LOCAL_FILE]: localFileFor(remotePost, { bodyMarkdown: 'Rewritten.' }),
    });

    await expect(pushPost({ client, workspace, renderMarkdown }, 'physics/first-post')).resolves.toBe(LOCAL_FILE);

    expect(updatePost).toHaveBeenCalledWith(
      'post-1',
      expect.objectContaining({ bodyMarkdown: 'Rewritten.', bodyHtml: '<p>Rewritten.</p>', headings: [] }),
      remotePost.createdAt,
    );
    expect(files.get(LOCAL_FILE)).toContain(`version: "${EDITED_AT}"`);
  });

  it('creates a post from a file without an id and moves the file when the path changes', async () => {
    const { client, createPost } = createFakeClient(buildPost());
    const { workspace, files } = createMemoryWorkspace({
      '.posts/drafts/idea.md': '---\ntitle: "Idea"\npath: "physics/idea"\n---\n\nBody.',
    });

    await expect(pushPost({ client, workspace, renderMarkdown }, 'drafts/idea')).resolves.toBe(
      '.posts/physics/idea.md',
    );

    expect(createPost).toHaveBeenCalledWith(expect.objectContaining({ path: 'physics/idea', isPublic: false }));
    expect([...files.keys()]).toStrictEqual(['.posts/physics/idea.md']);
    expect(files.get('.posts/physics/idea.md')).toContain('id: "created"');
  });

  it('explains a missing file and a missing version', async () => {
    const { client } = createFakeClient(buildPost());
    const { workspace } = createMemoryWorkspace({
      '.posts/physics/no-version.md': '---\nid: "post-1"\ntitle: "T"\n---\n\nBody.',
    });

    await expect(pushPost({ client, workspace, renderMarkdown }, 'physics/absent')).rejects.toThrow(
      '.posts/physics/absent.md does not exist. Pull the post or create the file first.',
    );
    await expect(pushPost({ client, workspace, renderMarkdown }, 'physics/no-version')).rejects.toThrow(
      '"version" is missing. Pull the post again before pushing.',
    );
  });
});
