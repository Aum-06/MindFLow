import { describe, expect, it } from "vitest";
import { loadEnv } from "./env.js";

describe("loadEnv", () => {
  const base = { DATABASE_URL: "postgresql://user:pw@localhost:5432/mindflow" };

  it("applies defaults", () => {
    const env = loadEnv(base);
    expect(env.NODE_ENV).toBe("development");
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual([]);
  });

  it("parses and trims CORS origins", () => {
    const env = loadEnv({ ...base, CORS_ORIGINS: "http://a.test, http://b.test ," });
    expect(env.CORS_ORIGINS).toEqual(["http://a.test", "http://b.test"]);
  });

  it("returns an empty list for blank CORS origins", () => {
    expect(loadEnv({ ...base, CORS_ORIGINS: "" }).CORS_ORIGINS).toEqual([]);
  });

  it("coerces the port", () => {
    expect(loadEnv({ ...base, PORT: "5555" }).PORT).toBe(5555);
  });

  it("fails fast on an invalid port", () => {
    expect(() => loadEnv({ ...base, PORT: "not-a-number" })).toThrow(/Invalid environment/);
  });

  it("rejects an unknown NODE_ENV", () => {
    expect(() => loadEnv({ ...base, NODE_ENV: "staging" })).toThrow(/Invalid environment/);
  });

  it("fails fast when DATABASE_URL is missing", () => {
    expect(() => loadEnv({})).toThrow(/Invalid environment/);
  });
});
