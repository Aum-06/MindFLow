import { describe, expect, it } from "vitest";
import { isValidTextContent } from "../../../src/modules/document/validation/text-content.js";

describe("text upload admission", () => {
  it("accepts valid UTF-8 including non-ASCII text", () => {
    expect(isValidTextContent(Buffer.from("Résumé — नमस्ते\n", "utf8"))).toBe(true);
  });

  it("rejects empty content, NUL and malformed UTF-8", () => {
    expect(isValidTextContent(Buffer.alloc(0))).toBe(false);
    expect(isValidTextContent(Buffer.from([0x61, 0, 0x62]))).toBe(false);
    expect(isValidTextContent(Buffer.from([0xc0, 0x80]))).toBe(false);
    expect(isValidTextContent(Buffer.from([0xe2, 0x82]))).toBe(false);
  });
});
