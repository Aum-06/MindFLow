import { describe, expect, it } from "vitest";
import {
  hashPassword,
  validatePassword,
  verifyPassword,
} from "../../../src/modules/auth/security/passwords.js";

describe("password policy", () => {
  it("requires at least twelve characters without composition rules", () => {
    expect(validatePassword("eleven chars")).toBe(true);
    expect(validatePassword("short words")).toBe(false);
    expect(validatePassword("a long phrase with spaces")).toBe(true);
  });

  it("rejects oversized input", () => {
    expect(validatePassword("a".repeat(1025))).toBe(false);
  });

  it("hashes using argon2id and checks the password", async () => {
    const hash = await hashPassword("a long phrase with spaces");
    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(verifyPassword(hash, "a long phrase with spaces")).resolves.toBe(true);
    await expect(verifyPassword(hash, "a different phrase")).resolves.toBe(false);
  });
});
