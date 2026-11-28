const REVISION_ID = /^[1-9]\d{0,15}$/;

export function parseRevisionId(value: string | null): number | null {
  return value !== null && REVISION_ID.test(value) ? Number(value) : null;
}
