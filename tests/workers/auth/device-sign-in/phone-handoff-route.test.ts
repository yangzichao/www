import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPhoneHandoffLink } from '../../../../src/features/auth/device-sign-in/phone-handoff-link';
import { findSessionUser } from '../../../../src/features/auth/session-store';
import { GET as redeemHandoff } from '../../../../src/pages/auth/device/handoff/[token]';
import { callRoute, TEST_SITE_ORIGIN } from '../../support/api-context';
import { ADMIN_PROFILE, resetDatabase } from '../../support/database';

async function newHandoffToken(): Promise<string> {
  const link = await createPhoneHandoffLink(env.DB, { profile: ADMIN_PROFILE, siteOrigin: TEST_SITE_ORIGIN });
  return new URL(link).pathname.replace('/auth/device/handoff/', '');
}

function openHandoffLink(token: string) {
  return callRoute(redeemHandoff, { path: `/auth/device/handoff/${token}`, params: { token }, sameOrigin: false });
}

describe('GET /auth/device/handoff/[token]', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('signs the phone in as the admin and opens the admin area', async () => {
    const { response, cookies } = await openHandoffLink(await newHandoffToken());
    const session = await findSessionUser(env.DB, cookies.valueOf('session') ?? '');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/admin/');
    expect(session).toMatchObject({ githubLogin: ADMIN_PROFILE.login, isAdmin: true });
    expect(cookies.writes[0]?.options).toMatchObject({ secure: true, httpOnly: true });
  });

  it('works only once', async () => {
    const token = await newHandoffToken();
    await openHandoffLink(token);
    const { response, cookies } = await openHandoffLink(token);

    expect(response.status).toBe(410);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(cookies.valueOf('session')).toBeUndefined();
  });

  it('refuses a token that was never issued', async () => {
    const { response } = await callRoute(redeemHandoff, { path: '/auth/device/handoff/', params: {} });

    expect(response.status).toBe(410);
  });
});
