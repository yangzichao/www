import { describe, expect, it } from 'vitest';
import { confirmationCodeFor } from '../../../../src/features/auth/device-sign-in/confirmation-code';
import { deviceApprovalUrl, phoneHandoffUrl } from '../../../../src/features/auth/device-sign-in/device-sign-in-urls';

const REQUEST_HASH = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

describe('device sign-in URLs', () => {
  it('put the handoff token in a link on the same site', () => {
    expect(phoneHandoffUrl('https://site.test', 'token-1')).toBe('https://site.test/auth/device/handoff/token-1');
  });

  it('point the approval QR code at the approval page for the request hash', () => {
    expect(deviceApprovalUrl('https://site.test', REQUEST_HASH)).toBe(
      `https://site.test/auth/device/approve/${REQUEST_HASH}/`,
    );
  });
});

describe('confirmationCodeFor', () => {
  it('shows the first six hash characters as two uppercase groups', () => {
    expect(confirmationCodeFor(REQUEST_HASH)).toBe('BA7-816');
  });
});
