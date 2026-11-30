const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function isTokenHash(value: string | undefined): value is string {
  return SHA256_HEX_PATTERN.test(value ?? '');
}
