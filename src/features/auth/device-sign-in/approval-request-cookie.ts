import type { AstroCookies } from 'astro';
import { randomBase64Url } from '../../http/base64';
import { hashToken } from '../token-hash';
import { confirmationCodeFor } from './confirmation-code';
import { DEVICE_SIGN_IN_COOKIE_PATH } from './device-sign-in-urls';

const APPROVAL_REQUEST_COOKIE = 'device_sign_in_request';
const APPROVAL_REQUEST_LIFETIME_SECONDS = 10 * 60;
const APPROVAL_REQUEST_TOKEN_BYTES = 32;

export interface ApprovalRequest {
  requestHash: string;
  confirmationCode: string;
}

export async function startApprovalRequest(cookies: AstroCookies, secure: boolean): Promise<ApprovalRequest> {
  const token = randomBase64Url(APPROVAL_REQUEST_TOKEN_BYTES);
  cookies.set(APPROVAL_REQUEST_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: DEVICE_SIGN_IN_COOKIE_PATH,
    maxAge: APPROVAL_REQUEST_LIFETIME_SECONDS,
  });
  const requestHash = await hashToken(token);
  return { requestHash, confirmationCode: confirmationCodeFor(requestHash) };
}

export function readApprovalRequestToken(cookies: AstroCookies): string | null {
  return cookies.get(APPROVAL_REQUEST_COOKIE)?.value ?? null;
}

export function clearApprovalRequestCookie(cookies: AstroCookies): void {
  cookies.delete(APPROVAL_REQUEST_COOKIE, { path: DEVICE_SIGN_IN_COOKIE_PATH });
}
