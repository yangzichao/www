import { describe, expect, it } from 'vitest';
import { hashToken, isTokenHash } from '../../../src/features/auth/token-hash';

const SHA256_OF_ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

describe('hashToken', () => {
  it('returns the lowercase hex SHA-256 of the token', async () => {
    await expect(hashToken('abc')).resolves.toBe(SHA256_OF_ABC);
  });
});

describe('isTokenHash', () => {
  it.each([
    { value: SHA256_OF_ABC, expected: true },
    { value: SHA256_OF_ABC.toUpperCase(), expected: false },
    { value: SHA256_OF_ABC.slice(1), expected: false },
    { value: `${SHA256_OF_ABC}0`, expected: false },
    { value: undefined, expected: false },
  ])('treats $value as a token hash: $expected', ({ value, expected }) => {
    expect(isTokenHash(value)).toBe(expected);
  });
});
