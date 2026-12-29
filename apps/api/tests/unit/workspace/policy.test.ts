import { describe, expect, it } from "vitest";
import { permitsWorkspaceAction } from "../../../src/modules/workspace/policies/workspace-policy.js";

describe("workspace permission boundaries", () => {
  it.each(["Owner", "Admin", "Member", "Viewer"])("allows %s to read", (role) => {
    expect(permitsWorkspaceAction(role, "read")).toBe(true);
    expect(permitsWorkspaceAction(role, "uploadDocument")).toBe(role !== "Viewer");
    expect(permitsWorkspaceAction(role, "editSettings")).toBe(role === "Owner");
    expect(permitsWorkspaceAction(role, "unknown")).toBe(false);
  });
  it("denies an unknown role", () => {
    expect(permitsWorkspaceAction("unknown", "read")).toBe(false);
    expect(permitsWorkspaceAction("unknown", "uploadDocument")).toBe(false);
    expect(permitsWorkspaceAction("unknown", "editSettings")).toBe(false);
  });
});
