const BEARER_PREFIX = 'Bearer ';

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

function digestsMatch(left: Uint8Array, right: Uint8Array): boolean {
  let difference = left.length ^ right.length;
  left.forEach((byte, index) => {
    difference |= byte ^ (right[index] ?? 0);
  });
  return difference === 0;
}

export async function matchesAgentToken(authorization: string, configuredToken: string | undefined): Promise<boolean> {
  if (!configuredToken || !authorization.startsWith(BEARER_PREFIX)) return false;
  const presentedToken = authorization.slice(BEARER_PREFIX.length).trim();
  const [presentedDigest, expectedDigest] = await Promise.all([sha256(presentedToken), sha256(configuredToken)]);
  return digestsMatch(presentedDigest, expectedDigest);
}
