import type {
  DeviceApprovalPollResponse,
  DeviceApprovalStatus,
} from '../../features/auth/device-sign-in/device-approval-status';
import { DEVICE_APPROVAL_POLL_PATH } from '../../features/auth/device-sign-in/device-sign-in-urls';

const POLL_INTERVAL_MILLISECONDS = 2000;
const SIGNING_IN_MESSAGE = 'Approved. Signing you in…';
const EXPIRED_MESSAGE = 'This code expired. Reload the page for a new one.';

async function fetchApprovalStatus(): Promise<DeviceApprovalStatus | null> {
  const response = await fetch(DEVICE_APPROVAL_POLL_PATH, { method: 'POST' }).catch(() => null);
  if (!response?.ok) return null;
  const { status } = await response.json<DeviceApprovalPollResponse>();
  return status;
}

function showStatus(container: HTMLElement, message: string) {
  const statusLine = container.querySelector('[data-device-approval-status]');
  if (statusLine) statusLine.textContent = message;
}

export function waitForDeviceApproval(): void {
  const container = document.querySelector<HTMLElement>('[data-device-approval]');
  if (!container) return;
  const returnPath = container.dataset.returnPath ?? '/';

  const pollOnce = async () => {
    const status = await fetchApprovalStatus();
    if (status === 'signed-in') {
      showStatus(container, SIGNING_IN_MESSAGE);
      location.assign(returnPath);
      return;
    }
    if (status === 'expired') {
      showStatus(container, EXPIRED_MESSAGE);
      container.dataset.expired = 'true';
      return;
    }
    setTimeout(() => void pollOnce(), POLL_INTERVAL_MILLISECONDS);
  };

  setTimeout(() => void pollOnce(), POLL_INTERVAL_MILLISECONDS);
}
