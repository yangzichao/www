import { expect, test } from '@playwright/test';
import { collectPageErrors, isolateFromThirdParties, signInAsAdmin } from './support/browser-guards.ts';
import { E2E_ORIGIN, E2E_POSTS_AGENT_TOKEN } from './support/e2e-fixtures.ts';

const AGENT_POST = {
  path: 'testing/e2e-history-post',
  title: 'Written by the agent',
  description: null,
  venue: null,
  tags: ['e2e'],
  bodyMarkdown: 'First line.\n\nSecond line.',
  bodyHtml: '<p>First line.</p>\n<p>Second line.</p>',
  headings: [],
  isPublic: false,
};

test.beforeEach(async ({ context }) => {
  await isolateFromThirdParties(context);
  await signInAsAdmin(context);
});

test('the history shows AI and web edits apart and restores an older one', async ({ page, playwright }) => {
  const errors = collectPageErrors(page);
  const agent = await playwright.request.newContext({
    baseURL: E2E_ORIGIN,
    extraHTTPHeaders: { authorization: `Bearer ${E2E_POSTS_AGENT_TOKEN}` },
  });
  const created = await agent.post('/api/posts', { data: AGENT_POST });
  expect(created.status()).toBe(201);
  const { post } = (await created.json()) as { post: { id: string } };
  await agent.dispose();

  await page.goto(`/admin/posts/${post.id}/`);
  await page.getByRole('textbox', { name: 'Title' }).fill('Renamed by hand');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByText(/^Created .+ · Edited .+$/)).toBeVisible();

  await page.goto('/admin/');

  await expect(page.locator(`[data-post-id="${post.id}"] .admin-post-dates`)).toContainText('on web');

  await page.goto(`/admin/posts/${post.id}/`);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('link', { name: 'History' }).click();

  const revisions = page.getByRole('navigation', { name: 'Revisions' }).getByRole('link');
  await expect(revisions).toHaveCount(2);
  await expect(revisions.nth(0)).toContainText('Web');
  await expect(revisions.nth(1)).toContainText('AI');

  const selected = page.getByRole('region', { name: 'Selected revision' });
  await expect(selected).toContainText('Current version');
  await expect(selected.getByRole('definition')).toContainText('Written by the agent → Renamed by hand');

  await revisions.nth(1).click();

  await expect(selected).toContainText('This is the earliest recorded version');

  await selected.getByRole('link', { name: 'Restore in editor' }).click();

  await expect(page).toHaveURL(`/admin/posts/${post.id}/`);
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Written by the agent');
  await expect(page.getByText('Unsaved changes')).toBeVisible();

  const deleted = await page.request.delete(`/api/posts/${post.id}`, { headers: { origin: E2E_ORIGIN } });
  expect(deleted.status()).toBe(200);
  expect(errors).toStrictEqual([]);
});
