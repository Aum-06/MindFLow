import { describe, expect, it, vi } from "vitest";
import type { createDatabase } from "@mindflow/database";
import { createUploadBatchService } from "../../../src/modules/document/services/upload-batch-service.js";
import { claimUploadSlot } from "../../../src/modules/document/services/upload-claim-service.js";

const claims = { userId: "user", sessionId: "session" };
const expired = new Date("2026-01-01T00:00:00Z");
const wall = new Date("2026-01-01T00:00:01Z");

function setup(rows: unknown[][]) {
  const query = vi.fn();
  for (const row of rows) query.mockResolvedValueOnce(row);
  const findUnique = vi.fn();
  const tx = {
    $queryRaw: query,
    $executeRaw: vi.fn(),
    documentUploadBatch: { findUnique },
    documentUploadSlot: { findUnique },
  };
  const database = {
    $transaction: async (fn: (value: typeof tx) => unknown) => fn(tx),
  } as unknown as ReturnType<typeof createDatabase>;
  return { database, findUnique };
}

describe("session expiry after waiting for upload locks", () => {
  it("denies batch creation after the session expires", async () => {
    const { database, findUnique } = setup([
      [],
      [{ id: "user" }],
      [{ id: "session", expiresAt: expired }],
      [{ role: "Owner" }],
      [{ now: wall, wall }],
    ]);
    const result = await createUploadBatchService(database).create("workspace", claims, "ref", [
      { name: "note.txt", size: 1 },
    ]);
    expect(result.kind).toBe("denied");
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("denies a slot claim after the session expires", async () => {
    const { database, findUnique } = setup([
      [{ id: "user" }],
      [{ id: "session", expiresAt: expired }],
      [{ role: "Member" }],
      [{ id: "batch", idempotencyKey: "ref", expiresAt: wall }],
      [{ id: "slot" }],
      [{ now: wall, wall }],
    ]);
    const result = await claimUploadSlot(database, "workspace", "batch", "slot", claims);
    expect(result.kind).toBe("denied");
    expect(findUnique).not.toHaveBeenCalled();
  });
});
