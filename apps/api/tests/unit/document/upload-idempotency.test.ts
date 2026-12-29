import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_CLOCK_SKEW_MS,
  UPLOAD_RETRY_WINDOW_MS,
  validateUploadReference,
} from "../../../src/modules/document/validation/upload-idempotency.js";

describe("upload retry references", () => {
  const time = 1_800_000_000_000;
  const reference = (created: number) => `${created}.7b66d40a-a37a-4e76-a00c-b17c2a8ee123`;

  it("accepts a reference for 30 days and then rejects it as expired", () => {
    expect(validateUploadReference(reference(time), time)).toEqual({
      kind: "valid",
      expiresAt: new Date(time + UPLOAD_RETRY_WINDOW_MS),
    });
    expect(validateUploadReference(reference(time), time + UPLOAD_RETRY_WINDOW_MS - 1).kind).toBe(
      "valid",
    );
    expect(validateUploadReference(reference(time), time + UPLOAD_RETRY_WINDOW_MS).kind).toBe(
      "expired",
    );
  });

  it("rejects malformed or unreasonably future-dated references", () => {
    expect(validateUploadReference("key", time).kind).toBe("invalid");
    expect(validateUploadReference(reference(time).toUpperCase(), time).kind).toBe("invalid");
    expect(validateUploadReference(reference(time + MAX_UPLOAD_CLOCK_SKEW_MS + 1), time).kind).toBe(
      "invalid",
    );
    expect(validateUploadReference(reference(time + MAX_UPLOAD_CLOCK_SKEW_MS), time).kind).toBe(
      "valid",
    );
  });
});
