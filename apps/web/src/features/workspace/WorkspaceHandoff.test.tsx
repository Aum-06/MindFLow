import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { WorkspaceContent, WorkspaceHandoff } from "./WorkspaceHandoff";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function show() {
  render(
    <MemoryRouter initialEntries={["/workspace"]}>
      <Routes>
        <Route path="/workspace" element={<WorkspaceHandoff />} />
        <Route path="/sign-in" element={<p>Sign-in page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
it("shows the unavailable handoff after a valid session", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, status: 200 })),
  );
  show();
  expect(await screen.findByText(/Workspace setup is coming soon/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Settings" })).toBeTruthy();
  expect(screen.queryByLabelText("Workspace name")).toBeNull();
});
it("restores the saved theme on a direct visit", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ theme: "dark" }) })),
  );
  show();
  await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
});
it("redirects when session and refresh are denied", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false, status: 401 })),
  );
  show();
  expect(await screen.findByText("Sign-in page")).toBeTruthy();
  expect(screen.queryByText(/Workspace setup is coming soon/)).toBeNull();
});
it("renews an expired access session", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({ ok: true, status: 200 }),
  );
  show();
  expect(await screen.findByText(/Workspace setup is coming soon/)).toBeTruthy();
});
it("offers retry when the session service fails", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ ok: true, status: 200 }),
  );
  show();
  expect(await screen.findByRole("alert")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/Workspace setup is coming soon/)).toBeTruthy();
});
it("presents the zero-workspace fixture without creating a workspace", () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  render(<WorkspaceContent state="empty" />);
  fireEvent.change(screen.getByLabelText("Workspace name"), { target: { value: "Ideas" } });
  expect(
    (screen.getByRole("button", { name: "Create workspace" }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(fetchMock).not.toHaveBeenCalled();
});
it("signs out and returns to sign-in", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ theme: "system" }) })),
  );
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
  expect(await screen.findByText("Sign-in page")).toBeTruthy();
});
it("reports a failed sign-out and keeps the handoff", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: !url.endsWith("logout"),
      status: url.endsWith("logout") ? 503 : 200,
      json: async () => ({ theme: "system" }),
    })),
  );
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
  expect((await screen.findByRole("alert")).textContent).toContain("Could not sign out");
});
