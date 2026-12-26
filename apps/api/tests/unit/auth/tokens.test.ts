import { describe, expect, it } from "vitest";
import { issueToken, verifyToken } from "../../../src/modules/auth/security/tokens.js";

const config = {
  key: new TextEncoder().encode("test-only-key-with-at-least-32-bytes"),
  issuer: "mindflow-test",
  audience: "mindflow-test-api",
};
const claims = { userId: "user-1", sessionId: "session-1" };

describe("session tokens", () => {
  it("accepts a valid token only for its intended purpose", async () => {
    const token = await issueToken(config, "access", claims, new Date(Date.now() + 60_000));
    await expect(verifyToken(config, "access", token)).resolves.toEqual(claims);
    await expect(verifyToken(config, "refresh", token)).rejects.toThrow();
  });

  it("rejects expired tokens and tokens signed with a different key", async () => {
    const expired = await issueToken(config, "access", claims, new Date(Date.now() - 1_000));
    await expect(verifyToken(config, "access", expired)).rejects.toThrow();
    const token = await issueToken(config, "refresh", claims, new Date(Date.now() + 60_000));
    await expect(
      verifyToken({ ...config, key: new Uint8Array(32) }, "refresh", token),
    ).rejects.toThrow();
  });

  it("rejects tokens issued for another audience", async () => {
    const token = await issueToken(config, "access", claims, new Date(Date.now() + 60_000));
    await expect(verifyToken({ ...config, audience: "other" }, "access", token)).rejects.toThrow();
  });
});
