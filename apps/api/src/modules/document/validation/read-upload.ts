import type { Readable } from "node:stream";

export const MAX_UPLOAD_BYTES = 10_000_000;
export const UPLOAD_TIMEOUT_MS = 60_000;

export class UploadReadError extends Error {
  constructor(readonly reason: "empty" | "too_large" | "timeout" | "interrupted") {
    super(reason);
    this.name = "UploadReadError";
  }
}

/** Read untrusted request bytes under a hard size and total-duration bound. */
export function readUpload(
  stream: Readable,
  options: { maxBytes?: number; timeoutMs?: number } = {},
): Promise<Buffer> {
  const maxBytes = options.maxBytes ?? MAX_UPLOAD_BYTES;
  const timeoutMs = options.timeoutMs ?? UPLOAD_TIMEOUT_MS;
  if (stream.readableEnded) return Promise.reject(new UploadReadError("empty"));
  if (stream.destroyed) return Promise.reject(new UploadReadError("interrupted"));
  return new Promise((resolve, reject) => {
    const buffer = Buffer.allocUnsafe(maxBytes);
    let size = 0;
    const cleanup = () => {
      clearTimeout(timer);
      stream.off("data", onData);
      stream.off("end", onEnd);
      stream.off("error", onError);
      stream.off("close", onClose);
    };
    const fail = (reason: UploadReadError["reason"]) => {
      // Leave the socket available for the caller to send an error response. The caller
      // must close the connection after responding because unread bytes can remain.
      stream.pause();
      cleanup();
      // A peer may reset the connection after rejection, before the caller closes it.
      const ignoreLateError = () => {};
      stream.on("error", ignoreLateError);
      stream.once("close", () => stream.off("error", ignoreLateError));
      reject(new UploadReadError(reason));
    };
    const onData = (chunk: unknown) => {
      if (!(chunk instanceof Uint8Array)) return fail("interrupted");
      if (chunk.byteLength > maxBytes - size) return fail("too_large");
      buffer.set(chunk, size);
      size += chunk.byteLength;
    };
    const onEnd = () => {
      cleanup();
      if (size === 0) reject(new UploadReadError("empty"));
      else resolve(buffer.subarray(0, size));
    };
    const onError = () => fail("interrupted");
    const onClose = () => fail("interrupted");
    const timer = setTimeout(() => fail("timeout"), timeoutMs);
    timer.unref();
    stream.on("data", onData);
    stream.once("end", onEnd);
    stream.once("error", onError);
    stream.once("close", onClose);
  });
}
