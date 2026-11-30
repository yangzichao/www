import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { redeemDeviceSignInGrant } from '../../../../features/auth/device-sign-in/device-sign-in-grant-store';
import { PHONE_HANDOFF_LANDING_PATH } from '../../../../features/auth/device-sign-in/device-sign-in-urls';
import { startSignedInSession } from '../../../../features/auth/start-signed-in-session';
import { plainTextResponse } from '../../../../features/http/plain-text-response';

export const prerender = false;

export const GET: APIRoute = async ({ params, url, cookies, redirect }) => {
  const profile = await redeemDeviceSignInGrant(env.DB, params.token ?? '');
  if (!profile) {
    return plainTextResponse(
      410,
      'This sign-in code expired or was already used. Make a new one on a signed-in device.',
    );
  }
  await startSignedInSession(cookies, env.DB, { profile, secure: url.protocol === 'https:' });
  return redirect(PHONE_HANDOFF_LANDING_PATH);
};
