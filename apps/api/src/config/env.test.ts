import { describe, expect, it } from "vitest";
import { loadEnv } from "./env.js";

const databaseEnv = { DATABASE_URL: "postgresql://localhost:5432/mindflow_test" };

describe("loadEnv", () => {
  it("applies defaults", () => {
    const env = loadEnv(databaseEnv);
    expect(env.NODE_ENV).toBe("development");
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual([]);
  });

  it("parses and trims CORS origins", () => {
    const env = loadEnv({ ...databaseEnv, CORS_ORIGINS: "http://a.test, http://b.test ," });
    expect(env.CORS_ORIGINS).toEqual(["http://a.test", "http://b.test"]);
  });

  it("returns an empty list for blank CORS origins", () => {
    expect(loadEnv({ ...databaseEnv, CORS_ORIGINS: "" }).CORS_ORIGINS).toEqual([]);
  });

  it("coerces the port", () => {
    expect(loadEnv({ ...databaseEnv, PORT: "5555" }).PORT).toBe(5555);
  });

  it("fails fast on an invalid port", () => {
    expect(() => loadEnv({ ...databaseEnv, PORT: "not-a-number" })).toThrow(/Invalid environment/);
  });

  it("rejects an unknown NODE_ENV", () => {
    expect(() => loadEnv({ ...databaseEnv, NODE_ENV: "staging" })).toThrow(/Invalid environment/);
  });

  it("rejects a missing or non-PostgreSQL database URL without exposing it", () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
    expect(() => loadEnv({ DATABASE_URL: "https://user:secret@example.com" })).toThrow(
      /DATABASE_URL/,
    );
    try {
      loadEnv({ DATABASE_URL: "https://user:secret@example.com" });
    } catch (error) {
      expect(String(error)).not.toContain("secret");
    }
  });
});
