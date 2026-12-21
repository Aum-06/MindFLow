import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { SettingsPage } from "./SettingsPage";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("loads and saves settings even when browser storage is unavailable", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage unavailable");
  });
  const profile = {
    displayName: "Alex",
    email: "alex@example.test",
    emailVerifiedAt: null,
    theme: "dark",
    timezone: "UTC",
  };
  const fetchMock = vi.fn(async (_path: string, init?: RequestInit) => ({
    ok: true,
    status: 200,
    json: async () => (init?.method === "POST" ? { ok: true } : profile),
  }));
  vi.stubGlobal("fetch", fetchMock);
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
  const name = await screen.findByLabelText("Display name");
  expect(screen.queryByText("Please sign in to view settings.")).toBeNull();
  fireEvent.change(name, { target: { value: "Sam" } });
  fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Settings saved."));
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/auth/profile",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ displayName: "Sam", theme: "dark", timezone: "UTC" }),
    }),
  );
});
