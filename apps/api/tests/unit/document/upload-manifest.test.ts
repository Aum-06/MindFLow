import { describe, expect, it } from "vitest";
import { uploadManifestSchema } from "../../../src/modules/document/validation/upload-manifest.js";

describe("upload manifests", () => {
  const file = { name: "notes.txt", size: 10_000_000 };

  it("accepts one through ten bounded file descriptors", () => {
    expect(uploadManifestSchema.safeParse({ files: [file] }).success).toBe(true);
    expect(uploadManifestSchema.safeParse({ files: Array(10).fill(file) }).success).toBe(true);
    expect(uploadManifestSchema.safeParse({ files: [] }).success).toBe(false);
    expect(uploadManifestSchema.safeParse({ files: Array(11).fill(file) }).success).toBe(false);
  });

  it("rejects oversized metadata and paths or controls in names", () => {
    for (const invalid of [
      { ...file, size: Number.MAX_SAFE_INTEGER + 1 },
      { ...file, name: "../notes.txt" },
      { ...file, name: "a\u0000.txt" },
      { ...file, name: "notes\u202etxt.pdf" },
      { ...file, name: "notes\u0085.txt" },
      { ...file, name: "a".repeat(256) },
      { ...file, extra: true },
    ]) {
      expect(uploadManifestSchema.safeParse({ files: [invalid] }).success).toBe(false);
    }
  });
});
