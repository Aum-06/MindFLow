import { PassThrough, Readable } from "node:stream";
import { createServer, request } from "node:http";
import { once } from "node:events";
import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  readUpload,
} from "../../../src/modules/document/validation/read-upload.js";

describe("upload stream bounds", () => {
  it("accepts exactly the maximum actual number of bytes", async () => {
    const result = await readUpload(Readable.from([Buffer.alloc(MAX_UPLOAD_BYTES)]));
    expect(result.byteLength).toBe(MAX_UPLOAD_BYTES);
  });

  it("rejects empty and oversized streams, including across chunks", async () => {
    await expect(readUpload(Readable.from([]))).rejects.toMatchObject({ reason: "empty" });
    await expect(
      readUpload(Readable.from([Buffer.alloc(6), Buffer.alloc(5)]), { maxBytes: 10 }),
    ).rejects.toMatchObject({ reason: "too_large" });
  });

  it("bounds total duration and handles interrupted streams", async () => {
    const stalled = new PassThrough();
    await expect(readUpload(stalled, { timeoutMs: 10 })).rejects.toMatchObject({
      reason: "timeout",
    });
    const interrupted = new PassThrough();
    const result = readUpload(interrupted);
    interrupted.destroy(new Error("connection closed"));
    await expect(result).rejects.toMatchObject({ reason: "interrupted" });
  });

  it("rejects an already disconnected stream without waiting for timeout", async () => {
    const interrupted = new PassThrough();
    const closed = once(interrupted, "close");
    interrupted.destroy();
    await closed;
    await expect(readUpload(interrupted)).rejects.toMatchObject({ reason: "interrupted" });
  });

  it("allows an HTTP handler to return 413 after an oversized request", async () => {
    const server = createServer((req, res) => {
      void readUpload(req, { maxBytes: 10 }).then(
        () => res.end("ok"),
        () => {
          res.writeHead(413, { Connection: "close" });
          res.end("too large");
        },
      );
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing server address");
    try {
      const result = await new Promise<{ status: number | undefined; body: string }>(
        (resolve, reject) => {
          const req = request({ host: "127.0.0.1", port: address.port, method: "POST" }, (res) => {
            let body = "";
            res.setEncoding("utf8");
            res.on("data", (chunk: string) => (body += chunk));
            res.on("end", () => resolve({ status: res.statusCode, body }));
          });
          req.on("error", reject);
          req.end(Buffer.alloc(11));
        },
      );
      expect(result).toEqual({ status: 413, body: "too large" });
    } finally {
      server.close();
      await once(server, "close");
    }
  });

  it("allows an HTTP handler to return a timeout while the client is still sending", async () => {
    const server = createServer((req, res) => {
      void readUpload(req, { maxBytes: 10, timeoutMs: 30 }).then(
        () => res.end("ok"),
        () => {
          res.writeHead(408, { Connection: "close" });
          res.end("timeout");
        },
      );
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing server address");
    try {
      const result = await new Promise<number | undefined>((resolve, reject) => {
        const req = request({ host: "127.0.0.1", port: address.port, method: "POST" }, (res) => {
          res.resume();
          res.on("end", () => resolve(res.statusCode));
        });
        req.on("error", reject);
        req.write("a");
      });
      expect(result).toBe(408);
    } finally {
      server.close();
      await once(server, "close");
    }
  });
});
