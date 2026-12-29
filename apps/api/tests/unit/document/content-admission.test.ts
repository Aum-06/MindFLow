import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  admitUploadContent,
  admitUploadContentWithValidation,
  isAdmittedUpload,
  type AdmittedUpload,
} from "../../../src/modules/document/validation/content-admission.js";

describe("upload content admission", () => {
  it("admits valid UTF-8 text with immutable, non-copyable evidence", () => {
    const result = admitUploadContent("notes.MD", Buffer.from("hello"));
    expect(result.kind).toBe("admitted");
    if (result.kind !== "admitted") throw new Error("Missing admission");
    expect(result.value.size).toBe(5);
    expect(isAdmittedUpload(result.value)).toBe(true);
    expect(Object.isFrozen(result.value)).toBe(true);
    expect(isAdmittedUpload({ ...result.value } as unknown as AdmittedUpload)).toBe(false);
    expect(isAdmittedUpload(Object.create(result.value) as AdmittedUpload)).toBe(false);
  });

  it("starts the format worker from the source tree", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const result = await admitUploadContentWithValidation("paper.pdf", await pdf.save());
    expect(result.kind).toBe("admitted");
  }, 30000);

  it("rejects malformed text and fails closed for formats without validators", () => {
    expect(admitUploadContent("notes.txt", Buffer.from([0x61, 0])).kind).toBe("invalid");
    expect(admitUploadContent("notes.txt", Buffer.from([0xff])).kind).toBe("invalid");
    expect(admitUploadContent("paper.txt", Buffer.from("%PDF-1.7\n1 0 obj\n")).kind).toBe(
      "invalid",
    );
    expect(admitUploadContent("paper.txt", Buffer.from(" \n%PDF-1.7\n1 0 obj\n")).kind).toBe(
      "invalid",
    );
    expect(admitUploadContent("notes.md", Buffer.from("PDF files start with %PDF-.")).kind).toBe(
      "admitted",
    );
    expect(admitUploadContent("notes.txt", Buffer.alloc(0)).kind).toBe("invalid");
    expect(admitUploadContent("paper.pdf", Buffer.from("%PDF-1.7"))).toEqual({
      kind: "unavailable",
    });
    expect(admitUploadContent("paper.docx", Buffer.from("PK"))).toEqual({ kind: "unavailable" });
  });
});
