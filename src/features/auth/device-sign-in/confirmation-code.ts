const CONFIRMATION_CODE_GROUP_LENGTH = 3;

export function confirmationCodeFor(requestHash: string): string {
  const firstGroup = requestHash.slice(0, CONFIRMATION_CODE_GROUP_LENGTH);
  const secondGroup = requestHash.slice(CONFIRMATION_CODE_GROUP_LENGTH, CONFIRMATION_CODE_GROUP_LENGTH * 2);
  return `${firstGroup}-${secondGroup}`.toUpperCase();
}
