import { describe, expect, it } from 'vitest';
import {
  clearApprovalRequestCookie,
  readApprovalRequestToken,
  startApprovalRequest,
} from '../../../../src/features/auth/device-sign-in/approval-request-cookie';
import { confirmationCodeFor } from '../../../../src/features/auth/device-sign-in/confirmation-code';
import { hashToken } from '../../../../src/features/auth/token-hash';
import { FakeCookieJar } from '../../../support/fake-cookies';

describe('approval request cookie', () => {
  it('keeps the secret in an http-only cookie and exposes only its hash', async () => {
    const jar = new FakeCookieJar();
    const request = await startApprovalRequest(jar.asAstroCookies(), true);
    const secret = readApprovalRequestToken(jar.asAstroCookies()) ?? '';

    expect(secret).toMatch(/^[\w-]{43}$/);
    expect(request).toStrictEqual({
      requestHash: await hashToken(secret),
      confirmationCode: confirmationCodeFor(await hashToken(secret)),
    });
    expect(jar.writes[0]?.options).toStrictEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/auth/device',
      maxAge: 600,
    });
  });

  it('starts a different request every time', async () => {
    const jar = new FakeCookieJar();
    const first = await startApprovalRequest(jar.asAstroCookies(), false);
    const second = await startApprovalRequest(jar.asAstroCookies(), false);

    expect(first.requestHash).not.toBe(second.requestHash);
  });

  it('reads nothing once cleared', () => {
    const jar = new FakeCookieJar({ device_sign_in_request: 'secret' });
    clearApprovalRequestCookie(jar.asAstroCookies());

    expect(readApprovalRequestToken(jar.asAstroCookies())).toBeNull();
    expect(jar.deletions).toStrictEqual(['device_sign_in_request']);
  });
});
