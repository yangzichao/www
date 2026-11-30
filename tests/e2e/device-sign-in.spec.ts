import { createHash } from 'node:crypto';
import { expect, test, type Browser, type BrowserContext } from '@playwright/test';
import { collectPageErrors, isolateFromThirdParties, signInAsAdmin } from './support/browser-guards.ts';

async function newIsolatedContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext();
  await isolateFromThirdParties(context);
  return context;
}

async function newSignedInAdminContext(browser: Browser): Promise<BrowserContext> {
  const context = await newIsolatedContext(browser);
  await signInAsAdmin(context);
  return context;
}

async function approvalRequestHash(context: BrowserContext): Promise<string> {
  const cookies = await context.cookies();
  const requestSecret = cookies.find((cookie) => cookie.name === 'device_sign_in_request')?.value ?? '';
  return createHash('sha256').update(requestSecret).digest('hex');
}

test('a signed-in computer hands its admin session to a phone with a one-time link', async ({ browser }) => {
  const computer = await newSignedInAdminContext(browser);
  const phone = await newIsolatedContext(browser);
  const computerPage = await computer.newPage();
  const phonePage = await phone.newPage();

  await computerPage.goto('/admin/');
  await computerPage.getByRole('link', { name: 'Sign in phone' }).click();

  await expect(computerPage.getByRole('img', { name: 'QR code that signs your phone in' })).toBeVisible();

  const handoffLink = (await computerPage.locator('[data-phone-handoff-link]').textContent()) ?? '';
  await phonePage.goto(handoffLink);

  await expect(phonePage).toHaveURL(/\/admin\/$/);
  await expect(phonePage.getByText(/^\d+ posts · \d+ public · \d+ private$/)).toBeVisible();

  const reusedLink = await phonePage.request.get(handoffLink, { maxRedirects: 0 });

  expect(reusedLink.status()).toBe(410);
});

test('a signed-in phone approves a new computer by scanning its sign-in code', async ({ browser }) => {
  const computer = await newIsolatedContext(browser);
  const phone = await newSignedInAdminContext(browser);
  const computerPage = await computer.newPage();
  const phonePage = await phone.newPage();
  const errors = collectPageErrors(computerPage);

  await computerPage.goto('/admin/comments/');

  await expect(computerPage).toHaveURL(/\/auth\/sign-in\/\?return_to=%2Fadmin%2Fcomments%2F$/);
  await expect(computerPage.getByRole('link', { name: 'Continue with GitHub' })).toHaveAttribute(
    'href',
    '/auth/github/login?intent=admin&return_to=%2Fadmin%2Fcomments%2F',
  );
  await expect(
    computerPage.getByRole('img', { name: 'QR code that lets a signed-in phone approve this sign-in' }),
  ).toBeVisible();

  const confirmationCode = (await computerPage.locator('[data-device-approval-code]').textContent()) ?? '';
  await phonePage.goto(`/auth/device/approve/${await approvalRequestHash(computer)}/`);

  await expect(phonePage.getByRole('heading', { name: 'Sign in another device?' })).toBeVisible();
  await expect(phonePage.getByText(confirmationCode, { exact: true })).toBeVisible();

  await phonePage.getByRole('button', { name: 'Approve' }).click();

  await expect(phonePage.getByRole('heading', { name: 'Approved' })).toBeVisible();
  await expect(computerPage).toHaveURL(/\/admin\/comments\/$/);
  await expect(computerPage.getByRole('link', { name: 'Comments' })).toHaveAttribute('aria-current', 'page');
  expect(errors).toStrictEqual([]);
});

test('the approval page asks a signed-out phone to sign in first', async ({ request }) => {
  const requestHash = createHash('sha256').update('any-request').digest('hex');
  const response = await request.get(`/auth/device/approve/${requestHash}/`, { maxRedirects: 0 });

  expect(response.status()).toBe(302);
  expect(response.headers().location).toBe(
    `/auth/sign-in/?return_to=${encodeURIComponent(`/auth/device/approve/${requestHash}/`)}`,
  );
});

test('the approval page is not found for a malformed request', async ({ request }) => {
  const response = await request.get('/auth/device/approve/not-a-hash/', { maxRedirects: 0 });

  expect(response.status()).toBe(404);
});

test('the approval page rejects a cross-site approval', async ({ browser }) => {
  const phone = await newSignedInAdminContext(browser);
  const requestHash = createHash('sha256').update('cross-site-request').digest('hex');
  const response = await phone.request.post(`/auth/device/approve/${requestHash}/`, {
    headers: { origin: 'https://evil.example', 'content-type': 'application/x-www-form-urlencoded' },
    data: '',
    maxRedirects: 0,
  });

  expect(response.status()).toBe(403);
});
