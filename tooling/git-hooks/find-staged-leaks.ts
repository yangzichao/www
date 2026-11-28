import { LOCAL_POSTS_DIRECTORY } from '../post-sync/local-post-location';

export interface StagedChanges {
  stagedPaths: string[];
  stagedDiff: string;
  agentToken: string | undefined;
}

export function findStagedLeaks({ stagedPaths, stagedDiff, agentToken }: StagedChanges): string[] {
  const leaks = stagedPaths
    .filter((stagedPath) => stagedPath.startsWith(`${LOCAL_POSTS_DIRECTORY}/`))
    .map((stagedPath) => `${stagedPath} is a pulled post. Push it with npm run post instead of committing it.`);
  if (agentToken && stagedDiff.includes(agentToken))
    leaks.push('The staged changes contain POSTS_AGENT_TOKEN. Remove it before committing.');
  return leaks;
}
