import { randomBase64Url } from '../../http/base64';
import type { GitHubProfile } from '../github-oauth';
import { hashToken } from '../token-hash';
import { grantDeviceSignIn } from './device-sign-in-grant-store';
import { phoneHandoffUrl } from './device-sign-in-urls';

const HANDOFF_TOKEN_BYTES = 32;

export async function createPhoneHandoffLink(
  database: D1Database,
  options: { profile: GitHubProfile; siteOrigin: string },
): Promise<string> {
  const token = randomBase64Url(HANDOFF_TOKEN_BYTES);
  await grantDeviceSignIn(database, await hashToken(token), options.profile);
  return phoneHandoffUrl(options.siteOrigin, token);
}
