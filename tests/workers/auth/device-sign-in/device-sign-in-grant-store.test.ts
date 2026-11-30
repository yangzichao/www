import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deviceSignInGrantLifetimeMinutes,
  grantDeviceSignIn,
  redeemDeviceSignInGrant,
} from '../../../../src/features/auth/device-sign-in/device-sign-in-grant-store';
import { createPhoneHandoffLink } from '../../../../src/features/auth/device-sign-in/phone-handoff-link';
import { hashToken } from '../../../../src/features/auth/token-hash';
import { ADMIN_PROFILE, resetDatabase } from '../../support/database';

const GRANTED_AT = new Date('2026-11-01T00:00:00.000Z');
const JUST_BEFORE_EXPIRY = new Date('2026-11-01T00:02:59.000Z');
const AT_EXPIRY = new Date('2026-11-01T00:03:00.000Z');

async function storedGrantCount(): Promise<number> {
  return (await env.DB.prepare('SELECT COUNT(*) AS count FROM device_sign_in_grants').first<number>('count')) ?? 0;
}

describe('device sign-in grant store', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(GRANTED_AT);
    await resetDatabase();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lasts three minutes', () => {
    expect(deviceSignInGrantLifetimeMinutes()).toBe(3);
  });

  it('redeems a grant once for the profile that approved it', async () => {
    await grantDeviceSignIn(env.DB, await hashToken('secret'), ADMIN_PROFILE);
    vi.setSystemTime(JUST_BEFORE_EXPIRY);

    await expect(redeemDeviceSignInGrant(env.DB, 'secret')).resolves.toStrictEqual(ADMIN_PROFILE);
    await expect(redeemDeviceSignInGrant(env.DB, 'secret')).resolves.toBeNull();
  });

  it('refuses a token whose hash was never granted', async () => {
    await grantDeviceSignIn(env.DB, await hashToken('secret'), ADMIN_PROFILE);

    await expect(redeemDeviceSignInGrant(env.DB, 'other-secret')).resolves.toBeNull();
  });

  it('refuses an expired grant and clears it out on the next grant', async () => {
    await grantDeviceSignIn(env.DB, await hashToken('stale'), ADMIN_PROFILE);
    vi.setSystemTime(AT_EXPIRY);

    await expect(redeemDeviceSignInGrant(env.DB, 'stale')).resolves.toBeNull();

    await grantDeviceSignIn(env.DB, await hashToken('fresh'), ADMIN_PROFILE);

    await expect(storedGrantCount()).resolves.toBe(1);
  });

  it('ignores a second approval of the same request', async () => {
    const requestHash = await hashToken('secret');
    await grantDeviceSignIn(env.DB, requestHash, ADMIN_PROFILE);
    await grantDeviceSignIn(env.DB, requestHash, ADMIN_PROFILE);

    await expect(storedGrantCount()).resolves.toBe(1);
  });
});

describe('createPhoneHandoffLink', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('stores only the hash of the token carried by the link', async () => {
    const link = new URL(
      await createPhoneHandoffLink(env.DB, { profile: ADMIN_PROFILE, siteOrigin: 'https://site.test' }),
    );
    const token = link.pathname.replace('/auth/device/handoff/', '');
    const stored = await env.DB.prepare('SELECT token_hash FROM device_sign_in_grants').first<string>('token_hash');

    expect(link.origin).toBe('https://site.test');
    expect(token).toMatch(/^[\w-]{43}$/);
    expect(stored).toBe(await hashToken(token));
  });
});
