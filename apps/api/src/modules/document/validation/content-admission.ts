import { createHash } from "node:crypto";
import { Worker } from "node:worker_threads";
import { MAX_UPLOAD_BYTES } from "./read-upload.js";
import { isValidTextContent } from "./text-content.js";
import { createUploadGate } from "./upload-gate.js";

const admittedBrand: unique symbol = Symbol("admitted upload");
const admittedValues = new WeakSet<object>();
const formatGate = createUploadGate(1);
export type AdmittedUpload = {
  readonly [admittedBrand]: true;
  readonly name: string;
  readonly fingerprint: string;
  readonly size: number;
};

export function isAdmittedUpload(value: AdmittedUpload): boolean {
  return typeof value === "object" && value !== null && admittedValues.has(value);
}

function admitted(name: string, bytes: Uint8Array): AdmittedUpload {
  const value = {
    name,
    size: bytes.length,
    fingerprint: createHash("sha256").update(bytes).digest("hex"),
  };
  Object.defineProperty(value, admittedBrand, { value: true });
  admittedValues.add(value);
  return Object.freeze(value) as AdmittedUpload;
}

/** Text admission only. Other formats must fail closed until their validators are installed. */
export function admitUploadContent(
  name: string,
  bytes: Uint8Array,
): { kind: "admitted"; value: AdmittedUpload } | { kind: "invalid" | "unavailable" } {
  if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) return { kind: "invalid" };
  if (!/\.(txt|md|markdown)$/i.test(name)) return { kind: "unavailable" };
  // PDFs can be entirely ASCII and otherwise pass UTF-8 text admission.
  if (/^\uFEFF?[ \t\r\n\f]*%PDF-\d/.test(Buffer.from(bytes.subarray(0, 1024)).toString("utf8")))
    return { kind: "invalid" };
  if (!isValidTextContent(bytes)) return { kind: "invalid" };
  // Ambiguous embedded headers need a structural check before text admission.
  if (/%PDF-\d\.\d/.test(Buffer.from(bytes.subarray(0, 1024)).toString("utf8")))
    return { kind: "unavailable" };
  return { kind: "admitted", value: admitted(name, bytes) };
}

/** Parse complex formats in a bounded worker; parser failures never admit content. */
export async function admitUploadContentWithValidation(
  name: string,
  bytes: Uint8Array,
): Promise<{ kind: "admitted"; value: AdmittedUpload } | { kind: "invalid" | "unavailable" }> {
  const complex = /\.(pdf|docx)$/i.test(name);
  const text = complex ? null : admitUploadContent(name, bytes);
  const probeTextPdf =
    !complex &&
    text?.kind === "unavailable" &&
    /\.(txt|md|markdown)$/i.test(name) &&
    isValidTextContent(bytes) &&
    /%PDF-\d\.\d/.test(Buffer.from(bytes.subarray(0, 1024)).toString("utf8"));
  if (!complex && !probeTextPdf) return text!;
  if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) return { kind: "invalid" };
  const release = formatGate.tryAcquire();
  if (!release) return { kind: "unavailable" };
  try {
    const fingerprint = createHash("sha256").update(bytes).digest("hex");
    const source = import.meta.url.endsWith(".ts");
    const result = await new Promise<"valid" | "invalid" | "unsupported" | "unavailable">(
      (resolve) => {
        const worker = new Worker(
          new URL(
            source ? "./format-validation-worker.ts" : "./format-validation-worker.js",
            import.meta.url,
          ),
          {
            workerData: { kind: probeTextPdf || /\.pdf$/i.test(name) ? "pdf" : "docx", bytes },
            resourceLimits: {
              maxOldGenerationSizeMb: 64,
              maxYoungGenerationSizeMb: 16,
              stackSizeMb: 4,
            },
            ...(source ? { execArgv: ["--import", import.meta.resolve("tsx")] } : {}),
          },
        );
        let settled = false;
        const finish = (value: "valid" | "invalid" | "unsupported" | "unavailable") => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          void worker.terminate().then(
            () => resolve(value),
            () => resolve("unavailable"),
          );
        };
        const timer = setTimeout(() => finish("unavailable"), 10_000);
        timer.unref();
        // Node's watch mode can forward dependency-tracking messages through
        // the worker channel before the validator reports its result.
        worker.on("message", (value: unknown) => {
          if (value === "valid" || value === "invalid" || value === "unsupported") finish(value);
        });
        worker.once("error", () => finish("unavailable"));
        worker.once("exit", () => finish("unavailable"));
      },
    );
    if (fingerprint !== createHash("sha256").update(bytes).digest("hex"))
      return { kind: "invalid" };
    if (probeTextPdf) {
      if (result === "valid") return { kind: "invalid" };
      return result === "invalid"
        ? { kind: "admitted", value: admitted(name, bytes) }
        : { kind: "unavailable" };
    }
    return result === "valid"
      ? { kind: "admitted", value: admitted(name, bytes) }
      : { kind: result === "invalid" ? "invalid" : "unavailable" };
  } finally {
    release();
  }
}
