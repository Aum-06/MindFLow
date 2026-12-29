import { createServer, request as httpRequest } from "node:http";
import { once } from "node:events";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { createDatabase } from "@mindflow/database";
import { createSilentLogger } from "@mindflow/observability";
import { createApp } from "../../../src/app/create-app.js";

const app = createApp({
  logger: createSilentLogger(),
  corsOrigins: ["http://localhost:5173"],
  checkDatabase: async () => {},
  auth: {
    database: {} as ReturnType<typeof createDatabase>,
    tokens: {
      key: new TextEncoder().encode("test-key-at-least-32-characters-long"),
      issuer: "test",
      audience: "test",
    },
    origins: ["http://localhost:5173"],
    secureCookies: false,
    dummyHash: "unused",
  },
});
const server = createServer(app);
const path =
  "/api/workspaces/00000000-0000-4000-8000-000000000001/documents/uploads/00000000-0000-4000-8000-000000000002/files/00000000-0000-4000-8000-000000000003";

describe("early upload rejection", () => {
  beforeAll(async () => {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
  });
  afterAll(async () => {
    server.close();
    await once(server, "close");
  });
  async function incomplete(origin: string, method = "POST") {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing server address");
    return new Promise<{ status: number | undefined; connection: string | undefined }>(
      (resolve, reject) => {
        const req = httpRequest(
          {
            host: "127.0.0.1",
            port: address.port,
            method,
            path,
            headers: {
              Origin: origin,
              "X-MindFlow-Request": "1",
              "Content-Type": "application/octet-stream",
              "Transfer-Encoding": "chunked",
              ...(method === "OPTIONS" ? { "Access-Control-Request-Method": "POST" } : {}),
            },
          },
          (res) => {
            res.resume();
            res.on("end", () =>
              resolve({ status: res.statusCode, connection: res.headers.connection }),
            );
          },
        );
        req.on("error", reject);
        req.write("x");
      },
    );
  }
  it("closes unfinished bodies after origin, session and rate-limit rejection", async () => {
    expect(await incomplete("http://localhost:5173", "OPTIONS")).toEqual({
      status: 204,
      connection: "close",
    });
    expect(await incomplete("http://invalid.test")).toEqual({ status: 403, connection: "close" });
    expect(await incomplete("http://localhost:5173")).toEqual({ status: 401, connection: "close" });
    for (let i = 0; i < 120; i++) await request(app).get("/missing");
    expect(await incomplete("http://localhost:5173")).toEqual({ status: 429, connection: "close" });
  }, 30000);
});
