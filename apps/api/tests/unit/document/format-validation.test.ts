import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { deflateRawSync } from "node:zlib";
import * as crc32 from "crc-32";
import { admitUploadContentWithValidation as admitInWorker } from "../../../src/modules/document/validation/content-admission.js";
import {
  validateDocx,
  validatePdf,
} from "../../../src/modules/document/validation/format-validation-worker.js";
import { compileBoundedQpdf } from "../../../src/modules/document/validation/bounded-qpdf.js";

async function admitUploadContentWithValidation(name: string, bytes: Buffer | Uint8Array) {
  // Exercise the same parser paths in the test process for V8 coverage as well as in the worker.
  if (name.endsWith(".docx")) await validateDocx(Buffer.from(bytes));
  if (name.endsWith(".pdf")) await validatePdf(Buffer.from(bytes));
  return admitInWorker(name, bytes);
}

function zip(entries: [string, string | Buffer][], deflateDirectories = false, forceZip64 = false) {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of entries) {
    const filename = Buffer.from(name);
    const bytes = Buffer.isBuffer(text) ? text : Buffer.from(text);
    const compressed = deflateDirectories && name.endsWith("/") ? deflateRawSync(bytes) : bytes;
    const method = compressed === bytes ? 0 : 8;
    const crc = crc32.buf(bytes) >>> 0;
    const extra = forceZip64 ? Buffer.alloc(20) : Buffer.alloc(0);
    if (forceZip64) {
      extra.writeUInt16LE(1, 0);
      extra.writeUInt16LE(16, 2);
      extra.writeBigUInt64LE(BigInt(bytes.length), 4);
      extra.writeBigUInt64LE(BigInt(compressed.length), 12);
    }
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(forceZip64 ? 45 : 20, 4);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(forceZip64 ? 0xffffffff : compressed.length, 18);
    local.writeUInt32LE(forceZip64 ? 0xffffffff : bytes.length, 22);
    local.writeUInt16LE(filename.length, 26);
    local.writeUInt16LE(extra.length, 28);
    const header = Buffer.concat([local, filename, extra, compressed]);
    locals.push(header);
    const index = Buffer.alloc(46);
    index.writeUInt32LE(0x02014b50, 0);
    index.writeUInt16LE(20, 4);
    index.writeUInt16LE(forceZip64 ? 45 : 20, 6);
    index.writeUInt16LE(method, 10);
    index.writeUInt32LE(crc, 16);
    index.writeUInt32LE(compressed.length, 20);
    index.writeUInt32LE(bytes.length, 24);
    index.writeUInt16LE(filename.length, 28);
    index.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([index, filename]));
    offset += header.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const entries: [string, string][] = [
  [
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  ],
  [
    "_rels/.rels",
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  ],
  [
    "word/document.xml",
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p/></w:body></w:document>',
  ],
];

describe("bounded PDF and DOCX admission", () => {
  it("detects a structurally valid ASCII PDF disguised as text without rejecting prose", async () => {
    let source = "%PDF-1.4\n";
    const offsets: number[] = [];
    for (const object of [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>",
    ]) {
      offsets.push(Buffer.byteLength(source));
      source += `${offsets.length} 0 obj\n${object}\nendobj\n`;
    }
    const xref = Buffer.byteLength(source);
    source += `xref\n0 4\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const bytes = Buffer.from(`ordinary prefix ${source}`);
    expect((await admitUploadContentWithValidation("document.pdf", bytes)).kind).toBe("admitted");
    expect((await admitUploadContentWithValidation("document.txt", bytes)).kind).toBe("invalid");
    expect(
      (
        await admitUploadContentWithValidation(
          "notes.txt",
          Buffer.from("The header is %PDF-1.7 in this explanation."),
        )
      ).kind,
    ).toBe("admitted");
  }, 30000);
  it("caps QPDF linear memory at 64 MiB", async () => {
    const module = await compileBoundedQpdf(
      import.meta.resolve("@arshad-shah/qpdf-wasm/qpdf.wasm"),
    );
    const imports: Record<string, Record<string, () => number>> = {};
    for (const item of WebAssembly.Module.imports(module)) {
      if (item.kind !== "function") throw new Error("Unexpected import");
      (imports[item.module] ??= {})[item.name] = () => 0;
    }
    const instance = new WebAssembly.Instance(module, imports);
    const exported = WebAssembly.Module.exports(module).find((item) => item.kind === "memory");
    if (!exported) throw new Error("Missing memory");
    const memory = instance.exports[exported.name] as WebAssembly.Memory;
    expect(memory.buffer.byteLength).toBeLessThanOrEqual(64 * 1024 * 1024);
    expect(() => memory.grow(1024)).toThrow();
  }, 30000);
  it("accepts a structural PDF and rejects damaged or mismatched bytes", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const bytes = Buffer.from(await pdf.save({ useObjectStreams: false }));
    expect((await admitUploadContentWithValidation("paper.pdf", bytes)).kind).toBe("admitted");
    const prefix = " \r\n";
    const prefixed = Buffer.concat([Buffer.from(prefix), bytes]);
    expect((await admitUploadContentWithValidation("prefixed.pdf", prefixed)).kind).toBe(
      "admitted",
    );
    const modern = Buffer.from(await pdf.save());
    expect((await admitUploadContentWithValidation("modern.pdf", modern)).kind).toBe("admitted");
    const brokenXref = Buffer.from(
      bytes.toString("latin1").replace(/\d{10} 00000 n/, "0000009999 00000 n"),
      "latin1",
    );
    expect(brokenXref.equals(bytes)).toBe(false);
    expect((await admitUploadContentWithValidation("broken.pdf", brokenXref)).kind).toBe("invalid");
    expect((await admitUploadContentWithValidation("paper.pdf", bytes.subarray(0, -20))).kind).toBe(
      "invalid",
    );
    expect((await admitUploadContentWithValidation("paper.pdf", Buffer.from("hello"))).kind).toBe(
      "invalid",
    );
  }, 30000);

  it("checks DOCX structure, relationships, XML and CRCs", async () => {
    const bytes = zip(entries);
    expect((await admitUploadContentWithValidation("report.docx", bytes)).kind).toBe("admitted");
    expect(
      (await admitUploadContentWithValidation("report.docx", zip(entries.slice(0, 2)))).kind,
    ).toBe("invalid");
    expect(
      (await admitUploadContentWithValidation("report.docx", zip([...entries, entries[0]!]))).kind,
    ).toBe("invalid");
    const corrupted = Buffer.from(bytes);
    corrupted[50] = corrupted[50]! ^ 1;
    expect((await admitUploadContentWithValidation("report.docx", corrupted)).kind).toBe("invalid");
    const malicious = [...entries] as [string, string][];
    malicious[2] = [
      "word/document.xml",
      '<!DOCTYPE x [<!ENTITY x "oops">]><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>',
    ];
    expect((await admitUploadContentWithValidation("report.docx", zip(malicious))).kind).toBe(
      "invalid",
    );
    const noBody = [...entries] as [string, string][];
    noBody[2] = [
      "word/document.xml",
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>',
    ];
    expect((await admitUploadContentWithValidation("report.docx", zip(noBody))).kind).toBe(
      "invalid",
    );
  }, 30000);

  it("rejects ambiguous ZIP and OOXML metadata and accepts strict relationships", async () => {
    const utf16le: [string, string | Buffer][] = [...entries];
    utf16le[2] = [
      "word/document.xml",
      Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(entries[2]![1], "utf16le")]),
    ];
    expect((await admitUploadContentWithValidation("utf16le.docx", zip(utf16le))).kind).toBe(
      "admitted",
    );
    const utf16be: [string, string | Buffer][] = [...entries];
    utf16be[2] = [
      "word/document.xml",
      Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(entries[2]![1], "utf16le").swap16()]),
    ];
    expect((await admitUploadContentWithValidation("utf16be.docx", zip(utf16be))).kind).toBe(
      "admitted",
    );
    expect(
      (await admitUploadContentWithValidation("zip64.docx", zip(entries, false, true))).kind,
    ).toBe("admitted");
    expect(
      (
        await admitUploadContentWithValidation(
          "report.docx",
          zip([...entries, ["empty/", ""]], true),
        )
      ).kind,
    ).toBe("admitted");
    expect(
      (
        await admitUploadContentWithValidation(
          "report.docx",
          zip([...entries, ["WORD/DOCUMENT.XML", "wrong"]]),
        )
      ).kind,
    ).toBe("invalid");
    expect(
      (await admitUploadContentWithValidation("report.docx", zip([...entries, ["evil/", "data"]])))
        .kind,
    ).toBe("invalid");
    const conflicting = [...entries] as [string, string][];
    conflicting[0] = [
      entries[0]![0],
      entries[0]![1].replace(
        "</Types>",
        '<Override PartName="/word/document.xml" ContentType="wrong"/></Types>',
      ),
    ];
    expect((await admitUploadContentWithValidation("report.docx", zip(conflicting))).kind).toBe(
      "invalid",
    );
    const badRelationship = [...entries] as [string, string][];
    badRelationship[1] = [
      entries[1]![0],
      entries[1]![1].replace(
        "</Relationships>",
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="other.xml"/></Relationships>',
      ),
    ];
    expect((await admitUploadContentWithValidation("report.docx", zip(badRelationship))).kind).toBe(
      "invalid",
    );
    const invalidMode = [...entries] as [string, string][];
    invalidMode[1] = [entries[1]![0], entries[1]![1].replace('Id="rId1"', 'TargetMode="Bogus"')];
    expect((await admitUploadContentWithValidation("report.docx", zip(invalidMode))).kind).toBe(
      "invalid",
    );
    const invalidId = [...entries] as [string, string][];
    invalidId[1] = [entries[1]![0], entries[1]![1].replace('Id="rId1"', 'Id="1"')];
    expect((await admitUploadContentWithValidation("report.docx", zip(invalidId))).kind).toBe(
      "invalid",
    );
    const mixedNamespace = [...entries] as [string, string][];
    mixedNamespace[2] = [
      "word/document.xml",
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:s="http://purl.oclc.org/ooxml/wordprocessingml/main"><s:body><s:p/></s:body></w:document>',
    ];
    expect((await admitUploadContentWithValidation("report.docx", zip(mixedNamespace))).kind).toBe(
      "invalid",
    );
    const mismatch = zip(entries);
    const localName = Buffer.from("word/document.xml");
    let location = -1;
    for (let at = 0; at < mismatch.length - 30; at++) {
      if (
        mismatch.readUInt32LE(at) === 0x04034b50 &&
        mismatch.subarray(at + 30, at + 30 + localName.length).equals(localName)
      ) {
        location = at + 30;
        break;
      }
    }
    expect(location).toBeGreaterThan(0);
    mismatch[location] = "W".charCodeAt(0);
    expect((await admitUploadContentWithValidation("report.docx", mismatch)).kind).toBe("invalid");
    const nested = zip([["inner.txt", "x"]]);
    const nestedDirectory = nested.readUInt32LE(nested.length - 6);
    const outer = zip([...entries, ["carrier.bin", nested.subarray(0, nestedDirectory)]]);
    const outerDirectory = outer.readUInt32LE(outer.length - 6);
    const carrierName = Buffer.from("carrier.bin");
    let carrierData = -1;
    for (let at = 0; at < outerDirectory - 30; at++) {
      if (
        outer.readUInt32LE(at) === 0x04034b50 &&
        outer.subarray(at + 30, at + 30 + carrierName.length).equals(carrierName)
      ) {
        carrierData = at + 30 + carrierName.length;
        break;
      }
    }
    expect(carrierData).toBeGreaterThan(0);
    const nestedIndex = Buffer.from(nested.subarray(nestedDirectory, nested.length - 22));
    nestedIndex.writeUInt32LE(carrierData, 42);
    const end = Buffer.from(outer.subarray(outer.length - 22));
    end.writeUInt16LE(entries.length + 2, 8);
    end.writeUInt16LE(entries.length + 2, 10);
    end.writeUInt32LE(end.readUInt32LE(12) + nestedIndex.length, 12);
    const overlapping = Buffer.concat([
      outer.subarray(0, outerDirectory),
      outer.subarray(outerDirectory, outer.length - 22),
      nestedIndex,
      end,
    ]);
    expect((await admitUploadContentWithValidation("overlap.docx", overlapping)).kind).toBe(
      "invalid",
    );
    const strict = [...entries] as [string, string][];
    strict[1] = [
      entries[1]![0],
      entries[1]![1]
        .replace(
          "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument",
          "http://purl.oclc.org/ooxml/officeDocument/relationships/officeDocument",
        )
        .replace('Target="word/document.xml"', 'Target="/word/document.xml"'),
    ];
    strict[2] = [
      entries[2]![0],
      entries[2]![1].replace(
        "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
        "http://purl.oclc.org/ooxml/wordprocessingml/main",
      ),
    ];
    expect((await admitUploadContentWithValidation("strict.docx", zip(strict))).kind).toBe(
      "admitted",
    );
  }, 60000);
});
