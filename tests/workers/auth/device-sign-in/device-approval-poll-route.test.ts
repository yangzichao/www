import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { grantDeviceSignIn } from '../../../../src/features/auth/device-sign-in/device-sign-in-grant-store';
import { findSessionUser } from '../../../../src/features/auth/session-store';
import { hashToken } from '../../../../src/features/auth/token-hash';
import { POST as pollApproval } from '../../../../src/pages/auth/device/poll';
import { callRoute } from '../../support/api-context';
import { ADMIN_PROFILE, resetDatabase } from '../../support/database';

const REQUEST_SECRET = 'request-secret-held-by-the-new-device';

function poll(options: { cookies?: Record<string, string>; sameOrigin?: boolean } = {}) {
  return callRoute(pollApproval, { method: 'POST', path: '/auth/device/poll', ...options });
}

describe('POST /auth/device/poll', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('reports an expired request when the request cookie is gone', async () => {
    const { response } = await poll();

    await expect(response.json()).resolves.toStrictEqual({ status: 'expired' });
  });

  it('keeps waiting until the phone approves', async () => {
    const { response, cookies } = await poll({ cookies: { device_sign_in_request: REQUEST_SECRET } });

    await expect(response.json()).resolves.toStrictEqual({ status: 'waiting' });
    expect(cookies.valueOf('session')).toBeUndefined();
  });

  it('signs the new device in once approved and drops the request cookie', async () => {
    await grantDeviceSignIn(env.DB, await hashToken(REQUEST_SECRET), ADMIN_PROFILE);
    const { response, cookies } = await poll({ cookies: { device_sign_in_request: REQUEST_SECRET } });
    const session = await findSessionUser(env.DB, cookies.valueOf('session') ?? '');

    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toStrictEqual({ status: 'signed-in' });
    expect(session).toMatchObject({ isAdmin: true });
    expect(cookies.deletions).toStrictEqual(['device_sign_in_request']);
  });

  it('rejects cross-origin polling without redeeming the approval', async () => {
    await grantDeviceSignIn(env.DB, await hashToken(REQUEST_SECRET), ADMIN_PROFILE);
    const { response } = await poll({ cookies: { device_sign_in_request: REQUEST_SECRET }, sameOrigin: false });
    const retry = await poll({ cookies: { device_sign_in_request: REQUEST_SECRET } });

    expect(response.status).toBe(403);
    await expect(retry.response.json()).resolves.toStrictEqual({ status: 'signed-in' });
  });
});
