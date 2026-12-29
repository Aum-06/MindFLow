import { describe, expect, it } from "vitest";
import { createUploadGate } from "../../../src/modules/document/validation/upload-gate.js";

describe("upload concurrency gate", () => {
  it("rejects requests at capacity and releases each permit at most once", () => {
    const gate = createUploadGate(2);
    const first = gate.tryAcquire();
    const second = gate.tryAcquire();
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(gate.tryAcquire()).toBeNull();
    first?.();
    first?.();
    const third = gate.tryAcquire();
    expect(third).not.toBeNull();
    expect(gate.tryAcquire()).toBeNull();
    second?.();
    third?.();
  });

  it("rejects invalid capacities", () => {
    expect(() => createUploadGate(0)).toThrow(RangeError);
    expect(() => createUploadGate(1.5)).toThrow(RangeError);
  });
});
