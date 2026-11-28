import { fileURLToPath } from 'node:url';
import { renderPostMarkdown } from '../../src/features/posts/rendering/render-post-markdown';
import { createNodePostSyncWorkspace } from './node-post-sync-workspace';
import { listRemotePosts, pullPost, pushPost, type PostSyncDependencies } from './post-sync-commands';
import { resolvePostSyncConfig } from './post-sync-config';
import { createPostsAgentClient } from './posts-agent-client';

const REPOSITORY_ROOT = fileURLToPath(new URL('../..', import.meta.url));

const USAGE = `Usage:
  npm run post -- list
  npm run post -- pull <category/slug> [--force]
  npm run post -- push <category/slug>`;

async function buildDependencies(): Promise<PostSyncDependencies> {
  const workspace = createNodePostSyncWorkspace(REPOSITORY_ROOT);
  const config = resolvePostSyncConfig(await workspace.readFile('.dev.vars'), process.env);
  return { client: createPostsAgentClient(config, fetch), workspace, renderMarkdown: renderPostMarkdown };
}

async function runCommand(commandArguments: string[]): Promise<string> {
  const [command, postPath, ...flags] = commandArguments;
  const dependencies = await buildDependencies();
  if (command === 'list') return (await listRemotePosts(dependencies)).join('\n');
  if (command === 'pull' && postPath)
    return `Pulled ${postPath} into ${await pullPost(dependencies, postPath, flags.includes('--force'))}`;
  if (command === 'push' && postPath) return `Pushed ${await pushPost(dependencies, postPath)}`;
  throw new Error(USAGE);
}

try {
  console.log(await runCommand(process.argv.slice(2)));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
