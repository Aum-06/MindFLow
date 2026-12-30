import { describe, expect, it, vi } from "vitest";
import type { createDatabase } from "@mindflow/database";
import { createDocumentRepository } from "../../../src/modules/document/repositories/document-repository.js";
import { documentListQuery } from "../../../src/modules/document/validation/document-inputs.js";

describe("document list query", () => {
  it("accepts bounded filters and rejects invalid or repeated inputs", () => {
    expect(documentListQuery.parse({})).toEqual({ sort: "uploaded", direction: "desc" });
    expect(documentListQuery.safeParse({ search: "x".repeat(256) }).success).toBe(false);
    expect(documentListQuery.safeParse({ type: "invalid" }).success).toBe(false);
    expect(documentListQuery.safeParse({ sort: ["name", "size"] }).success).toBe(false);
    expect(documentListQuery.safeParse({ unknown: "value" }).success).toBe(false);
  });

  it("scopes queries to the workspace and membership, escapes wildcards, and orders ties", () => {
    const findMany = vi.fn();
    const database = { document: { findMany } } as unknown as ReturnType<typeof createDatabase>;
    createDocumentRepository(database).list("workspace", "user", {
      search: "a_%\\b",
      type: "TXT",
      sort: "name",
      direction: "asc",
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: "workspace",
          deletionRequestedAt: null,
          workspace: { memberships: { some: { userId: "user" } } },
          displayName: { contains: "a\\_\\%\\\\b", mode: "insensitive" },
          sourceType: "TXT",
        },
        orderBy: [{ displayName: "asc" }, { id: "asc" }],
      }),
    );
  });
});
