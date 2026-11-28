import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { PostSyncWorkspace } from './post-sync-commands';

function isMissingFileError(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

export function createNodePostSyncWorkspace(rootDirectory: string): PostSyncWorkspace {
  return {
    async readFile(relativePath) {
      try {
        return await readFile(join(rootDirectory, relativePath), 'utf8');
      } catch (error) {
        if (isMissingFileError(error)) return null;
        throw error;
      }
    },
    async writeFile(relativePath, content) {
      const absolutePath = join(rootDirectory, relativePath);
      await mkdir(dirname(absolutePath), { recursive: true });
      await writeFile(absolutePath, content);
    },
    async removeFile(relativePath) {
      await rm(join(rootDirectory, relativePath), { force: true });
    },
  };
}
