import type { AstroCookies } from 'astro';
import type { GitHubProfile } from './github-oauth';
import { writeSessionCookie } from './session-cookie';
import { createSession } from './session-store';

export async function startSignedInSession(
  cookies: AstroCookies,
  database: D1Database,
  options: { profile: GitHubProfile; secure: boolean },
): Promise<void> {
  const sessionToken = await createSession(database, options.profile);
  writeSessionCookie(cookies, sessionToken, options.secure);
}
