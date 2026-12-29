/** Used by both batch creation and retention; UUID casing must not split the lock. */
export function uploadLockName(workspaceId: string, userId: string, reference: string): string {
  return `${workspaceId.toLowerCase()}:${userId.toLowerCase()}:${reference}`;
}
