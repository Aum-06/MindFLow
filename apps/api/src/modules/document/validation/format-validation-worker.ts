/// <reference lib="webworker" />
import { parentPort, workerData } from "node:worker_threads";
import { run } from "@arshad-shah/qpdf-wasm";
import * as yauzl from "yauzl";
import crc32 from "crc-32";
import { SaxesParser } from "saxes";
import { compileBoundedQpdf } from "./bounded-qpdf.js";

type Result = "valid" | "invalid" | "unsupported";
const MAX_ENTRIES = 256;
const MAX_EXPANDED = 30_000_000;
const MAX_XML = 8_000_000;
const MAX_RATIO = 100;
const contentNs = "http://schemas.openxmlformats.org/package/2006/content-types";
const relationNs = "http://schemas.openxmlformats.org/package/2006/relationships";
const documentNs = new Set([
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  "http://purl.oclc.org/ooxml/wordprocessingml/main",
]);

export async function validatePdf(bytes: Buffer): Promise<Result> {
  const signature = bytes.indexOf(Buffer.from("%PDF-"));
  if (signature < 0 || signature > 1023) return "invalid";
  try {
    const result = await run(
      ["--suppress-recovery", "--check", "input.pdf"],
      { "input.pdf": bytes },
      { compileWasm: compileBoundedQpdf },
    );
    // QPDF exit 3 denotes warnings, including repaired or structurally suspect files.
    return result.exitCode === 0 ? "valid" : "invalid";
  } catch {
    return "unsupported";
  }
}

type XmlEncoding = "utf-8" | "utf-16le" | "utf-16be";
function decodeXml(bytes: Buffer): { text: string; encoding: XmlEncoding } {
  const encoding: XmlEncoding =
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? "utf-16le"
      : bytes[0] === 0xfe && bytes[1] === 0xff
        ? "utf-16be"
        : bytes[0] === 0x3c && bytes[1] === 0
          ? "utf-16le"
          : bytes[0] === 0 && bytes[1] === 0x3c
            ? "utf-16be"
            : "utf-8";
  return { text: new TextDecoder(encoding, { fatal: true }).decode(bytes), encoding };
}

function validateXml(name: string, text: string, encoding: XmlEncoding): boolean {
  let root = false;
  let required = false;
  let depth = 0;
  let bodies = 0;
  let matchingEntries = 0;
  let rootNamespace = "";
  const relationIds = new Set<string>();
  let inBody = false;
  let bodyContent = false;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("xmldecl", (declaration) => {
    const declared = declaration.encoding?.toLowerCase();
    if (
      declared &&
      !(encoding === "utf-8"
        ? declared === "utf-8"
        : declared === "utf-16" || declared === encoding)
    )
      throw new Error("Mismatched XML encoding");
  });
  parser.on("doctype", () => {
    throw new Error("DTD not permitted");
  });
  parser.on("opentag", (tag) => {
    depth++;
    if (!root) {
      root =
        name === "[Content_Types].xml"
          ? tag.local === "Types" && tag.uri === contentNs
          : name === "_rels/.rels"
            ? tag.local === "Relationships" && tag.uri === relationNs
            : tag.local === "document" && documentNs.has(tag.uri);
      if (!root) throw new Error("Invalid root");
      rootNamespace = tag.uri;
    }
    const attribute = (key: string) =>
      Object.values(tag.attributes).find((item) => item.local === key && item.uri === "")?.value;
    if (
      name === "_rels/.rels" &&
      depth === 2 &&
      tag.local === "Relationship" &&
      tag.uri === relationNs
    ) {
      const id = attribute("Id");
      const mode = attribute("TargetMode");
      if (
        !id ||
        // XML NameChar includes combining marks intentionally.
        // eslint-disable-next-line no-misleading-character-class
        !/^[_A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u02ff\u0370-\u037d\u037f-\u1fff\u200c-\u200d\u2070-\u218f\u2c00-\u2fef\u3001-\ud7ff\uf900-\ufdcf\ufdf0-\ufffd\u{10000}-\u{effff}][_A-Za-z0-9.\-\u00b7\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u02ff\u0300-\u036f\u0370-\u037d\u037f-\u1fff\u200c-\u200d\u203f-\u2040\u2070-\u218f\u2c00-\u2fef\u3001-\ud7ff\uf900-\ufdcf\ufdf0-\ufffd\u{10000}-\u{effff}]*$/u.test(
          id,
        ) ||
        relationIds.has(id) ||
        !attribute("Type") ||
        !attribute("Target") ||
        (mode !== undefined && mode !== "Internal" && mode !== "External")
      )
        throw new Error("Invalid relationship");
      relationIds.add(id);
    }
    if (
      name === "[Content_Types].xml" &&
      depth === 2 &&
      tag.local === "Override" &&
      tag.uri === contentNs
    ) {
      const part = attribute("PartName");
      if (
        part &&
        decodeURIComponent(part).normalize("NFC").toLowerCase() === "/word/document.xml"
      ) {
        matchingEntries++;
        required =
          attribute("ContentType") ===
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";
      }
    }
    if (
      name === "_rels/.rels" &&
      depth === 2 &&
      tag.local === "Relationship" &&
      tag.uri === relationNs &&
      [
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument",
        "http://purl.oclc.org/ooxml/officeDocument/relationships/officeDocument",
      ].includes(attribute("Type") ?? "")
    ) {
      matchingEntries++;
      required =
        ["word/document.xml", "/word/document.xml"].includes(attribute("Target") ?? "") &&
        [undefined, "Internal"].includes(attribute("TargetMode"));
    }
    if (
      name === "word/document.xml" &&
      depth === 2 &&
      tag.local === "body" &&
      tag.uri === rootNamespace
    ) {
      bodies++;
      inBody = true;
    }
    if (
      inBody &&
      depth === 3 &&
      tag.uri === rootNamespace &&
      ["p", "tbl", "sdt", "customXml", "altChunk", "sectPr"].includes(tag.local)
    )
      bodyContent = true;
  });
  parser.on("closetag", () => {
    if (inBody && depth === 2) inBody = false;
    depth--;
  });
  try {
    parser.write(text).close();
    return (
      root &&
      (name === "word/document.xml"
        ? bodies === 1 && bodyContent
        : required && matchingEntries === 1)
    );
  } catch {
    return false;
  }
}

export async function validateDocx(bytes: Buffer): Promise<Result> {
  if (!bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) return "invalid";
  return new Promise((resolve) => {
    let settled = false;
    let zip: yauzl.ZipFile | undefined;
    const finish = (value: Result) => {
      if (settled) return;
      settled = true;
      zip?.close();
      resolve(value);
    };
    yauzl.fromBuffer(
      bytes,
      { lazyEntries: true, validateEntrySizes: true, strictFileNames: true },
      (error, opened) => {
        if (error || !opened) return finish("invalid");
        zip = opened;
        if (zip.entryCount < 3 || zip.entryCount > MAX_ENTRIES) return finish("invalid");
        const centralOffset = (zip as unknown as { readEntryCursor: number }).readEntryCursor;
        if (
          !Number.isSafeInteger(centralOffset) ||
          centralOffset < 0 ||
          centralOffset + 4 > bytes.length ||
          bytes.readUInt32LE(centralOffset) !== 0x02014b50
        )
          return finish("invalid");
        let total = 0;
        const ranges: { start: number; end: number }[] = [];
        const seen = new Set<string>();
        const required = new Set(["[Content_Types].xml", "_rels/.rels", "word/document.xml"]);
        zip.on("error", () => finish("invalid"));
        zip.on("end", () => finish(required.size === 0 ? "valid" : "invalid"));
        zip.on("entry", (entry) => {
          const name = entry.fileName;
          const header = entry.relativeOffsetOfLocalHeader;
          if (
            !Number.isSafeInteger(header) ||
            header < 0 ||
            header + 30 > bytes.length ||
            bytes.readUInt32LE(header) !== 0x04034b50
          )
            return finish("invalid");
          const flags = bytes.readUInt16LE(header + 6);
          const method = bytes.readUInt16LE(header + 8);
          const localCrc = bytes.readUInt32LE(header + 14);
          let localCompressed = bytes.readUInt32LE(header + 18);
          let localExpanded = bytes.readUInt32LE(header + 22);
          const zip64 = localCompressed === 0xffffffff || localExpanded === 0xffffffff;
          const nameLength = bytes.readUInt16LE(header + 26);
          const extraLength = bytes.readUInt16LE(header + 28);
          const dataStart = header + 30 + nameLength + extraLength;
          const dataEnd = dataStart + entry.compressedSize;
          let extentEnd = dataEnd;
          if (
            dataStart > bytes.length ||
            dataEnd > bytes.length ||
            flags !== entry.generalPurposeBitFlag ||
            method !== entry.compressionMethod ||
            !bytes.subarray(header + 30, header + 30 + nameLength).equals(Buffer.from(name, "utf8"))
          )
            return finish("invalid");
          if (zip64) {
            let extra = header + 30 + nameLength;
            let found = false;
            while (extra + 4 <= dataStart) {
              const type = bytes.readUInt16LE(extra);
              const length = bytes.readUInt16LE(extra + 2);
              const end = extra + 4 + length;
              if (end > dataStart) return finish("invalid");
              if (type === 1) {
                if (found) return finish("invalid");
                found = true;
                let field = extra + 4;
                const readSize = () => {
                  if (field + 8 > end) throw new Error("Invalid ZIP64 size");
                  const value = bytes.readBigUInt64LE(field);
                  field += 8;
                  if (value > BigInt(Number.MAX_SAFE_INTEGER))
                    throw new Error("Invalid ZIP64 size");
                  return Number(value);
                };
                try {
                  if (localExpanded === 0xffffffff) localExpanded = readSize();
                  if (localCompressed === 0xffffffff) localCompressed = readSize();
                } catch {
                  return finish("invalid");
                }
              }
              extra = end;
            }
            if (!found || extra !== dataStart) return finish("invalid");
          }
          if (
            !(flags & 8) &&
            (localCrc !== entry.crc32 ||
              localCompressed !== entry.compressedSize ||
              localExpanded !== entry.uncompressedSize)
          )
            return finish("invalid");
          if (flags & 8) {
            if (
              ![0, entry.crc32].includes(localCrc) ||
              ![0, entry.compressedSize].includes(localCompressed) ||
              ![0, entry.uncompressedSize].includes(localExpanded) ||
              dataEnd + 12 > bytes.length
            )
              return finish("invalid");
            const descriptor = bytes.readUInt32LE(dataEnd) === 0x08074b50 ? dataEnd + 4 : dataEnd;
            if (zip64) {
              if (
                descriptor + 20 > bytes.length ||
                bytes.readUInt32LE(descriptor) !== entry.crc32 ||
                bytes.readBigUInt64LE(descriptor + 4) !== BigInt(entry.compressedSize) ||
                bytes.readBigUInt64LE(descriptor + 12) !== BigInt(entry.uncompressedSize)
              )
                return finish("invalid");
            } else if (
              descriptor + 12 > bytes.length ||
              bytes.readUInt32LE(descriptor) !== entry.crc32 ||
              bytes.readUInt32LE(descriptor + 4) !== entry.compressedSize ||
              bytes.readUInt32LE(descriptor + 8) !== entry.uncompressedSize
            )
              return finish("invalid");
            extentEnd = descriptor + (zip64 ? 20 : 12);
          }
          if (
            extentEnd > centralOffset ||
            ranges.some((range) => header < range.end && range.start < extentEnd)
          )
            return finish("invalid");
          ranges.push({ start: header, end: extentEnd });
          let canonical: string;
          try {
            canonical = decodeURIComponent(name).normalize("NFC").toLowerCase();
          } catch {
            return finish("invalid");
          }
          if (
            canonical.includes("\\") ||
            canonical.includes("\0") ||
            canonical.split("/").some((part) => part === "." || part === "..")
          )
            return finish("invalid");
          if (
            seen.has(canonical) ||
            entry.isEncrypted() ||
            ![0, 8].includes(entry.compressionMethod)
          )
            return finish("invalid");
          seen.add(canonical);
          total += entry.uncompressedSize;
          if (
            total > MAX_EXPANDED ||
            entry.uncompressedSize > MAX_EXPANDED ||
            (entry.uncompressedSize > 0 &&
              (entry.compressedSize === 0 ||
                entry.uncompressedSize / entry.compressedSize > MAX_RATIO)) ||
            (required.has(name) && entry.uncompressedSize > MAX_XML)
          )
            return finish("invalid");
          if (name.endsWith("/")) {
            if (entry.uncompressedSize !== 0 || entry.crc32 !== 0) return finish("invalid");
          }
          zip!.openReadStream(entry, (streamError, stream) => {
            if (streamError || !stream) return finish("invalid");
            let size = 0;
            let crc = 0;
            const chunks: Buffer[] = [];
            stream.on("error", () => finish("invalid"));
            stream.on("data", (chunk: Buffer) => {
              size += chunk.length;
              if (size > entry.uncompressedSize || size > MAX_EXPANDED) {
                stream.destroy();
                finish("invalid");
                return;
              }
              crc = crc32.buf(chunk, crc);
              if (required.has(name)) chunks.push(chunk);
            });
            stream.on("end", () => {
              if (size !== entry.uncompressedSize || crc >>> 0 !== entry.crc32 >>> 0)
                return finish("invalid");
              if (required.has(name)) {
                try {
                  const xml = decodeXml(Buffer.concat(chunks));
                  if (!validateXml(name, xml.text, xml.encoding)) return finish("invalid");
                } catch {
                  return finish("invalid");
                }
                required.delete(name);
              }
              zip!.readEntry();
            });
          });
        });
        zip.readEntry();
      },
    );
  });
}

if (parentPort) {
  const input = workerData as { kind: "pdf" | "docx"; bytes: Uint8Array };
  const bytes = Buffer.from(input.bytes);
  const result = input.kind === "pdf" ? await validatePdf(bytes) : await validateDocx(bytes);
  parentPort.postMessage(result);
}
