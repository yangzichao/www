import { describe, expect, it } from 'vitest';
import { parseDevVars } from '../../../tooling/post-sync/parse-dev-vars';
import { DEFAULT_API_ORIGIN, resolvePostSyncConfig } from '../../../tooling/post-sync/post-sync-config';

describe('parseDevVars', () => {
  it('reads plain and quoted values and skips comments and junk', () => {
    const variables = parseDevVars(
      ['# local secrets', 'PLAIN=value', 'DOUBLE="quoted value"', "SINGLE='x=y'", '', 'no separator', '=orphan'].join(
        '\n',
      ),
    );

    expect([...variables]).toStrictEqual([
      ['PLAIN', 'value'],
      ['DOUBLE', 'quoted value'],
      ['SINGLE', 'x=y'],
    ]);
  });
});

describe('resolvePostSyncConfig', () => {
  it('takes the token from .dev.vars and defaults to the live site', () => {
    expect(resolvePostSyncConfig('POSTS_AGENT_TOKEN=from-file\n', {})).toStrictEqual({
      apiOrigin: DEFAULT_API_ORIGIN,
      agentToken: 'from-file',
    });
  });

  it('lets the environment override .dev.vars and trims a trailing slash', () => {
    const config = resolvePostSyncConfig('POSTS_AGENT_TOKEN=from-file\nPOSTS_API_ORIGIN=http://file.test', {
      POSTS_AGENT_TOKEN: 'from-env',
      POSTS_API_ORIGIN: 'http://localhost:8788/',
    });

    expect(config).toStrictEqual({ apiOrigin: 'http://localhost:8788', agentToken: 'from-env' });
  });

  it('reads the origin from .dev.vars when the environment has none', () => {
    expect(resolvePostSyncConfig('POSTS_AGENT_TOKEN=t\nPOSTS_API_ORIGIN=http://file.test', {}).apiOrigin).toBe(
      'http://file.test',
    );
  });

  it('explains a missing token', () => {
    expect(() => resolvePostSyncConfig(null, {})).toThrow(
      'POSTS_AGENT_TOKEN is missing. Add it to .dev.vars or the environment.',
    );
  });
});
