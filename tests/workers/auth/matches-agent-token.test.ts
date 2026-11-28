import { describe, expect, it } from 'vitest';
import { matchesAgentToken } from '../../../src/features/auth/post-editor/matches-agent-token';

describe('matchesAgentToken', () => {
  it('accepts the configured bearer token', async () => {
    await expect(matchesAgentToken('Bearer secret-token', 'secret-token')).resolves.toBe(true);
  });

  it.each([
    { header: 'Bearer other-token', configured: 'secret-token' },
    { header: 'Bearer secret-token-longer', configured: 'secret-token' },
    { header: 'secret-token', configured: 'secret-token' },
    { header: 'Bearer ', configured: 'secret-token' },
    { header: 'Bearer secret-token', configured: undefined },
    { header: 'Bearer ', configured: '' },
  ])('refuses $header against $configured', async ({ header, configured }) => {
    await expect(matchesAgentToken(header, configured)).resolves.toBe(false);
  });
});
