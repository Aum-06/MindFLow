import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { Library } from "../../../src/features/library/Library";
const ok = (body: unknown) => ({
  ok: true,
  status: 200,
  headers: { get: () => "user" },
  json: async () => body,
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("distinguishes failure and empty, and moves focus during retry", async () => {
  let resolve!: (value: ReturnType<typeof ok>) => void;
  const pending = new Promise<ReturnType<typeof ok>>((r) => {
    resolve = r;
  });
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500, headers: { get: () => "user" } })
      .mockReturnValueOnce(pending),
  );
  render(
    <MemoryRouter>
      <Library workspaceId="one" user="user" />
    </MemoryRouter>,
  );
  const retry = await screen.findByRole("button", { name: "Try again" });
  retry.focus();
  fireEvent.click(retry);
  expect(document.activeElement).toBe(screen.getByRole("status"));
  await act(async () => {
    resolve(ok([]));
  });
  expect(await screen.findByText("No documents yet")).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Documents" }));
});
it("ignores an old workspace response after switching", async () => {
  let resolve!: (value: ReturnType<typeof ok>) => void;
  const pending = new Promise<ReturnType<typeof ok>>((r) => {
    resolve = r;
  });
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      url.includes("/one/")
        ? pending
        : Promise.resolve(
            ok([
              {
                id: "b",
                displayName: "Current",
                sourceType: "TXT",
                byteSize: "1",
                createdAt: "2026-01-01",
              },
            ]),
          ),
    ),
  );
  const view = render(
    <MemoryRouter>
      <Library key="one" workspaceId="one" user="user" />
    </MemoryRouter>,
  );
  view.rerender(
    <MemoryRouter>
      <Library key="two" workspaceId="two" user="user" />
    </MemoryRouter>,
  );
  expect(await screen.findByText("Current")).toBeTruthy();
  await act(async () => {
    resolve(
      ok([
        { id: "a", displayName: "Old", sourceType: "TXT", byteSize: "1", createdAt: "2026-01-01" },
      ]),
    );
  });
  await waitFor(() => expect(screen.queryByText("Old")).toBeNull());
});
