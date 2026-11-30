import { renderSVG } from 'uqr';

const QUIET_ZONE_MODULES = 2;

export function renderQrCodeSvg(text: string): string {
  return renderSVG(text, { ecc: 'M', border: QUIET_ZONE_MODULES });
}
