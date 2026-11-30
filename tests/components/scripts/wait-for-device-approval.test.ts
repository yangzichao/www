import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitForDeviceApproval } from '../../../src/scripts/auth/wait-for-device-approval';
import { stubBrowserFetch } from '../support/browser-fetch';

const POLL_INTERVAL_MILLISECONDS = 2000;

function renderApprovalPanel() {
  document.body.innerHTML = `
    <div data-device-approval data-return-path="/admin/comments/">
      <p data-device-approval-status role="status"></p>
    </div>`;
}

function statusText(): string {
  return document.querySelector('[data-device-approval-status]')?.textContent ?? '';
}

function answerPollsWith(...answers: (() => Response)[]) {
  const remaining = [...answers];
  return stubBrowserFetch({
    'POST /auth/device/poll': () => (remaining.shift() ?? answers.at(-1))?.() ?? new Response(),
  });
}

const waiting = () => Response.json({ status: 'waiting' });

describe('waitForDeviceApproval', () => {
  let assignedLocations: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    assignedLocations = [];
    vi.spyOn(location, 'assign').mockImplementation((url) => {
      assignedLocations.push(String(url));
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does nothing on a page without an approval panel', async () => {
    document.body.innerHTML = '';
    const polls = answerPollsWith(waiting);
    waitForDeviceApproval();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MILLISECONDS * 3);

    expect(polls).toHaveLength(0);
  });

  it('keeps polling while waiting and goes to the return path once signed in', async () => {
    renderApprovalPanel();
    const polls = answerPollsWith(waiting, waiting, () => Response.json({ status: 'signed-in' }));
    waitForDeviceApproval();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MILLISECONDS * 5);

    expect(polls).toHaveLength(3);
    expect(assignedLocations).toStrictEqual(['/admin/comments/']);
    expect(statusText()).toBe('Approved. Signing you in…');
  });

  it('keeps polling through network and server errors', async () => {
    renderApprovalPanel();
    const polls = answerPollsWith(
      () => {
        throw new TypeError('offline');
      },
      () => new Response('down', { status: 503 }),
      waiting,
    );
    waitForDeviceApproval();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MILLISECONDS * 3);

    expect(polls).toHaveLength(3);
    expect(statusText()).toBe('');
  });

  it('stops and asks for a reload once the request expires', async () => {
    renderApprovalPanel();
    const polls = answerPollsWith(() => Response.json({ status: 'expired' }));
    waitForDeviceApproval();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MILLISECONDS * 4);

    expect(polls).toHaveLength(1);
    expect(statusText()).toBe('This code expired. Reload the page for a new one.');
    expect(document.querySelector<HTMLElement>('[data-device-approval]')?.dataset.expired).toBe('true');
  });

  it('falls back to the home page when no return path is given', async () => {
    document.body.innerHTML = '<div data-device-approval></div>';
    answerPollsWith(() => Response.json({ status: 'signed-in' }));
    waitForDeviceApproval();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MILLISECONDS);

    expect(assignedLocations).toStrictEqual(['/']);
  });
});
