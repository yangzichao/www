import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import {
  clearApprovalRequestCookie,
  readApprovalRequestToken,
} from '../../../features/auth/device-sign-in/approval-request-cookie';
import type { DeviceApprovalPollResponse } from '../../../features/auth/device-sign-in/device-approval-status';
import { redeemDeviceSignInGrant } from '../../../features/auth/device-sign-in/device-sign-in-grant-store';
import { startSignedInSession } from '../../../features/auth/start-signed-in-session';
import { jsonError, jsonNoStore } from '../../../features/http/json-responses';
import { isSameOriginRequest } from '../../../features/http/same-origin';

export const prerender = false;

function pollResponse(body: DeviceApprovalPollResponse): Response {
  return jsonNoStore(body);
}

export const POST: APIRoute = async ({ request, url, cookies }) => {
  if (!isSameOriginRequest(request, url)) return jsonError(403, 'Cross-origin request rejected.');
  const requestToken = readApprovalRequestToken(cookies);
  if (!requestToken) return pollResponse({ status: 'expired' });
  const profile = await redeemDeviceSignInGrant(env.DB, requestToken);
  if (!profile) return pollResponse({ status: 'waiting' });
  clearApprovalRequestCookie(cookies);
  await startSignedInSession(cookies, env.DB, { profile, secure: url.protocol === 'https:' });
  return pollResponse({ status: 'signed-in' });
};
