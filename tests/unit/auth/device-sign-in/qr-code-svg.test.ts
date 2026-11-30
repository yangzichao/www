import { describe, expect, it } from 'vitest';
import { renderQrCodeSvg } from '../../../../src/features/auth/device-sign-in/qr-code-svg';

describe('renderQrCodeSvg', () => {
  it('renders a square SVG that differs for different links', () => {
    const first = renderQrCodeSvg('https://site.test/auth/device/handoff/first');
    const second = renderQrCodeSvg('https://site.test/auth/device/handoff/second');
    const [, width, height] = /viewBox="0 0 (\d+) (\d+)"/.exec(first) ?? [];

    expect(first).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(width).toBe(height);
    expect(first).not.toBe(second);
  });
});
