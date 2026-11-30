import type { GitHubProfile } from '../github-oauth';
import { hashToken } from '../token-hash';

const GRANT_LIFETIME_MINUTES = 3;
const GRANT_LIFETIME_MILLISECONDS = GRANT_LIFETIME_MINUTES * 60 * 1000;

interface GrantRow {
  github_user_id: number;
  github_login: string;
  github_avatar_url: string;
}

export function deviceSignInGrantLifetimeMinutes(): number {
  return GRANT_LIFETIME_MINUTES;
}

export async function grantDeviceSignIn(database: D1Database, tokenHash: string, profile: GitHubProfile) {
  const now = Date.now();
  await database.batch([
    database.prepare('DELETE FROM device_sign_in_grants WHERE expires_at <= ?1').bind(new Date(now).toISOString()),
    database
      .prepare(
        `INSERT INTO device_sign_in_grants (token_hash, github_user_id, github_login, github_avatar_url, created_at, expires_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT (token_hash) DO NOTHING`,
      )
      .bind(
        tokenHash,
        profile.id,
        profile.login,
        profile.avatarUrl,
        new Date(now).toISOString(),
        new Date(now + GRANT_LIFETIME_MILLISECONDS).toISOString(),
      ),
  ]);
}

export async function redeemDeviceSignInGrant(database: D1Database, token: string): Promise<GitHubProfile | null> {
  const row = await database
    .prepare(
      `DELETE FROM device_sign_in_grants WHERE token_hash = ?1 AND expires_at > ?2
       RETURNING github_user_id, github_login, github_avatar_url`,
    )
    .bind(await hashToken(token), new Date().toISOString())
    .first<GrantRow>();
  if (!row) return null;
  return { id: row.github_user_id, login: row.github_login, avatarUrl: row.github_avatar_url };
}
