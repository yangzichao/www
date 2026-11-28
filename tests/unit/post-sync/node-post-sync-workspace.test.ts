import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createNodePostSyncWorkspace } from '../../../tooling/post-sync/node-post-sync-workspace';

describe('node post sync workspace', () => {
  let rootDirectory = '';

  beforeEach(async () => {
    rootDirectory = await mkdtemp(join(tmpdir(), 'post-sync-'));
  });

  afterEach(async () => {
    await rm(rootDirectory, { recursive: true, force: true });
  });

  it('writes into nested folders, reads back, and removes', async () => {
    const workspace = createNodePostSyncWorkspace(rootDirectory);

    await workspace.writeFile('.posts/physics/a.md', 'hello');

    await expect(workspace.readFile('.posts/physics/a.md')).resolves.toBe('hello');

    await workspace.removeFile('.posts/physics/a.md');

    await expect(workspace.readFile('.posts/physics/a.md')).resolves.toBeNull();
  });

  it('rethrows read errors other than a missing file', async () => {
    const workspace = createNodePostSyncWorkspace(rootDirectory);
    await workspace.writeFile('folder/file.md', 'x');

    await expect(workspace.readFile('folder')).rejects.toThrow('EISDIR');
  });
});
