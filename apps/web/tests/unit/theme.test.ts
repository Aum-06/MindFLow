import { afterEach, expect, it, vi } from "vitest";
import { applyCachedTheme, applyTheme, restoreTheme } from "../../src/shared/theme/theme";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-theme");
});
it("restores an active account theme", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue({ status: 200, ok: true, json: async () => ({ theme: "dark" }) });
  vi.stubGlobal("fetch", fetchMock);
  await restoreTheme(new AbortController().signal);
  expect(document.documentElement.dataset.theme).toBe("dark");
});
it("does not refresh a signed-out session on public page load", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ status: 401, ok: false });
  vi.stubGlobal("fetch", fetchMock);
  await restoreTheme(new AbortController().signal);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it("does not let an older profile response overwrite a new theme", async () => {
  let finish!: (value: unknown) => void;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  vi.stubGlobal("fetch", vi.fn().mockReturnValue(pending));
  const restoring = restoreTheme(new AbortController().signal);
  applyTheme("light");
  finish({ ok: true, json: async () => ({ theme: "dark" }) });
  await restoring;
  expect(document.documentElement.dataset.theme).toBe("light");
});
it("continues startup when browser storage is unavailable", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("storage unavailable");
  });
  expect(() => applyCachedTheme()).not.toThrow();
});
