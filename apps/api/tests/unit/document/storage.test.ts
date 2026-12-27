import { expect, it } from "vitest";
import { createSourceSigner } from "../../../src/modules/document/storage/source-storage.js";
it("signs only the requested object for a short-lived GET", async () => {
  const sign = createSourceSigner({
    accountId: "fixture",
    accessKeyId: "access",
    secretAccessKey: "secret",
    bucket: "development",
  });
  const url = new URL(await sign("fixture/opaque-key"));
  expect(url.hostname).toBe("development.fixture.r2.cloudflarestorage.com");
  expect(url.pathname).toBe("/fixture/opaque-key");
  expect(url.searchParams.get("X-Amz-Expires")).toBe("60");
  expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("host");
  expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy();
});
it("fails safely when storage configuration is incomplete", async () => {
  const sign = createSourceSigner({
    accountId: "",
    accessKeyId: "",
    secretAccessKey: "",
    bucket: "",
  });
  await expect(sign("key")).rejects.toThrow("Storage unavailable");
});
