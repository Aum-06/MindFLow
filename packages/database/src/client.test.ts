import { describe, expect, it } from "vitest";
import { prisma } from "./index.js";

describe("@mindflow/database", () => {
  it("exposes a Prisma client instance", () => {
    expect(prisma).toBeDefined();
  });
});
