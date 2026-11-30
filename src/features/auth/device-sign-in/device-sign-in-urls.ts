export const DEVICE_SIGN_IN_COOKIE_PATH = '/auth/device';
export const DEVICE_APPROVAL_POLL_PATH = `${DEVICE_SIGN_IN_COOKIE_PATH}/poll`;
export const PHONE_HANDOFF_PAGE_PATH = '/admin/phone-sign-in/';
export const PHONE_HANDOFF_LANDING_PATH = '/admin/';

export function phoneHandoffUrl(siteOrigin: string, token: string): string {
  return new URL(`${DEVICE_SIGN_IN_COOKIE_PATH}/handoff/${token}`, siteOrigin).toString();
}

export function deviceApprovalUrl(siteOrigin: string, requestHash: string): string {
  return new URL(`${DEVICE_SIGN_IN_COOKIE_PATH}/approve/${requestHash}/`, siteOrigin).toString();
}
