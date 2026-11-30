import { describe, expect, it } from 'vitest';
import { ADMIN_GITHUB_USER_ID, isAdminGitHubUser } from '../../../src/features/auth/admin-identity';
import { adminGitHubSignInUrl, adminSignInUrl, commentSignInUrl } from '../../../src/features/auth/admin-sign-in-url';
import { toGitHubProfile, toPublicViewer } from '../../../src/features/auth/session-user';
import { parseSignInIntent } from '../../../src/features/auth/sign-in-intent';

describe('sign-in intent', () => {
  it('only grants the admin intent when asked for exactly', () => {
    expect(parseSignInIntent('admin')).toBe('admin');
    expect(parseSignInIntent('ADMIN')).toBe('comment');
    expect(parseSignInIntent(null)).toBe('comment');
  });
});

describe('admin identity', () => {
  it('matches the owner by immutable GitHub user id', () => {
    expect(isAdminGitHubUser(ADMIN_GITHUB_USER_ID)).toBe(true);
    expect(isAdminGitHubUser(ADMIN_GITHUB_USER_ID + 1)).toBe(false);
  });
});

describe('sign-in URLs', () => {
  it('send the admin to the sign-in choice page with the return path', () => {
    expect(adminSignInUrl('/admin/comments/')).toBe('/auth/sign-in/?return_to=%2Fadmin%2Fcomments%2F');
  });

  it('encode the intent and return path for GitHub', () => {
    expect(adminGitHubSignInUrl('/admin/comments/')).toBe(
      '/auth/github/login?intent=admin&return_to=%2Fadmin%2Fcomments%2F',
    );
    expect(commentSignInUrl('/blog/a/#comments')).toBe(
      '/auth/github/login?intent=comment&return_to=%2Fblog%2Fa%2F%23comments',
    );
  });
});

describe('toGitHubProfile', () => {
  it('turns a signed-in user back into the GitHub profile a new session needs', () => {
    expect(
      toGitHubProfile({
        githubUserId: 7,
        githubLogin: 'octo',
        githubAvatarUrl: 'https://avatars.test/7',
        isAdmin: true,
      }),
    ).toStrictEqual({ id: 7, login: 'octo', avatarUrl: 'https://avatars.test/7' });
  });
});

describe('toPublicViewer', () => {
  it('exposes only what the browser needs', () => {
    expect(
      toPublicViewer({
        githubUserId: 7,
        githubLogin: 'octo',
        githubAvatarUrl: 'https://avatars.test/7',
        isAdmin: false,
      }),
    ).toStrictEqual({ login: 'octo', avatarUrl: 'https://avatars.test/7', isAdmin: false });
    expect(toPublicViewer(null)).toBeNull();
  });
});
