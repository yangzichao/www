import { describe, expect, it } from 'vitest';
import { findStagedLeaks } from '../../../tooling/git-hooks/find-staged-leaks';

describe('findStagedLeaks', () => {
  it('passes ordinary changes', () => {
    expect(
      findStagedLeaks({ stagedPaths: ['src/a.ts'], stagedDiff: '+const a = 1;', agentToken: 'secret-token' }),
    ).toStrictEqual([]);
  });

  it('flags pulled posts and the agent token', () => {
    expect(
      findStagedLeaks({
        stagedPaths: ['.posts/physics/a.md', 'src/a.ts'],
        stagedDiff: '+const token = "secret-token";',
        agentToken: 'secret-token',
      }),
    ).toStrictEqual([
      '.posts/physics/a.md is a pulled post. Push it with npm run post instead of committing it.',
      'The staged changes contain POSTS_AGENT_TOKEN. Remove it before committing.',
    ]);
  });

  it('skips the token check when no token is configured', () => {
    expect(findStagedLeaks({ stagedPaths: [], stagedDiff: '+anything', agentToken: undefined })).toStrictEqual([]);
  });
});
