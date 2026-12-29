export const UPLOAD_RETRY_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_UPLOAD_CLOCK_SKEW_MS = 5 * 60 * 1000;

/** A timestamped random reference remains recognizably expired after its row is removed. */
export function validateUploadReference(
  value: unknown,
  now: number,
): { kind: "valid" | "expired"; expiresAt: Date } | { kind: "invalid" } {
  if (typeof value !== "string") return { kind: "invalid" };
  const match =
    /^(\d{13})\.([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/.exec(value);
  if (!match) return { kind: "invalid" };
  const created = Number(match[1]);
  if (!Number.isSafeInteger(created) || created > now + MAX_UPLOAD_CLOCK_SKEW_MS)
    return { kind: "invalid" };
  const expiresAt = created + UPLOAD_RETRY_WINDOW_MS;
  if (now >= expiresAt) return { kind: "expired", expiresAt: new Date(expiresAt) };
  return { kind: "valid", expiresAt: new Date(expiresAt) };
}
