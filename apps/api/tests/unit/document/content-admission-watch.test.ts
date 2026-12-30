import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";

vi.mock("node:worker_threads", () => ({
  Worker: class extends EventEmitter {
    constructor() {
      super();
      queueMicrotask(() => {
        this.emit("message", { "watch:import": ["file:///dependency"] });
        this.emit("message", "valid");
      });
    }

    terminate() {
      return Promise.resolve(0);
    }
  },
}));

import { admitUploadContentWithValidation } from "../../../src/modules/document/validation/content-admission.js";

describe("PDF validation under Node watch mode", () => {
  it("waits for the validation result after a dependency notification", async () => {
    const result = await admitUploadContentWithValidation("file.pdf", Buffer.from("test"));
    expect(result.kind).toBe("admitted");
  });
});
