import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseDevVars } from '../post-sync/parse-dev-vars';
import { findStagedLeaks } from './find-staged-leaks';

function git(...gitArguments: string[]): string {
  return execFileSync('git', gitArguments, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function readDevVarsText(): string {
  try {
    return readFileSync('.dev.vars', 'utf8');
  } catch {
    return '';
  }
}

const leaks = findStagedLeaks({
  stagedPaths: git('diff', '--cached', '--name-only').split('\n').filter(Boolean),
  stagedDiff: git('diff', '--cached', '--unified=0'),
  agentToken: parseDevVars(readDevVarsText()).get('POSTS_AGENT_TOKEN'),
});

for (const leak of leaks) console.error(leak);
if (leaks.length > 0) process.exitCode = 1;
