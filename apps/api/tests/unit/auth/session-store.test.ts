import { describe, expect, it, vi } from "vitest";
import type { createDatabase } from "@mindflow/database";
import { createSessionStore } from "../../../src/modules/auth/repositories/session-store.js";

const claims = { userId: "user-1", sessionId: "session-1" };
const now = new Date("2030-01-01T00:00:00Z");

describe("session store", () => {
  it("checks identity, account status, expiry and revocation together", async () => {
    const count = vi.fn().mockResolvedValue(1);
    const db = { session: { count } } as unknown as ReturnType<typeof createDatabase>;
    await expect(createSessionStore(db).isActive(claims, now)).resolves.toBe(true);
    expect(count).toHaveBeenCalledWith({
      where: {
        id: claims.sessionId,
        userId: claims.userId,
        revokedAt: null,
        expiresAt: { gt: now },
        user: { status: "active" },
      },
    });
    count.mockResolvedValue(0);
    await expect(createSessionStore(db).isActive(claims, now)).resolves.toBe(false);
  });

  it("revokes only the identified user session and propagates database failures", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const tx = { session: { updateMany }, $queryRaw: vi.fn() };
    const db = {
      $transaction: (fn: (value: typeof tx) => unknown) => fn(tx),
    } as unknown as ReturnType<typeof createDatabase>;
    const store = createSessionStore(db);
    await expect(store.revoke(claims, now)).resolves.toBe(true);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: claims.sessionId, userId: claims.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    updateMany.mockRejectedValue(new Error("unavailable"));
    await expect(store.revoke(claims, now)).rejects.toThrow("unavailable");
  });
});
