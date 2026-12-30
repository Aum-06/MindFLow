import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { act } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SettingsPage } from "../../../src/features/settings/pages/SettingsPage";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("offers retry if settings never finish loading", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  );
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15000);
  });
  expect(screen.getByRole("alert").textContent).toContain("Could not load settings");
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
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
it("shows a loading state until the session check finishes", async () => {
  let resolve!: (value: unknown) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    ),
  );
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
  expect(screen.getByRole("status").textContent).toContain("Loading");
  expect(screen.queryByText(/Please sign in/)).toBeNull();
  resolve({
    ok: true,
    status: 200,
    json: async () => ({
      displayName: "Alex",
      email: "a@example.test",
      emailVerifiedAt: null,
      theme: "light",
      timezone: "UTC",
    }),
  });
  expect(await screen.findByLabelText("Display name")).toBeTruthy();
});
it("distinguishes a service failure from a signed-out session and permits retry", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false, status: 503 })),
  );
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
  expect((await screen.findByRole("alert")).textContent).toContain("Could not load settings");
  expect(screen.queryByText(/Please sign in/)).toBeNull();
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "← Back to workspace" }).getAttribute("href")).toBe(
    "/workspace",
  );
});
it("returns to the workspace that opened settings", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false, status: 503 })),
  );
  render(
    <MemoryRouter initialEntries={[{ pathname: "/settings", state: { from: "/workspace/123" } }]}>
      <SettingsPage />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "← Back to workspace" }).getAttribute("href")).toBe(
    "/workspace/123",
  );
  expect(screen.getByRole("link", { name: /MindFlow/ }).getAttribute("href")).toBe(
    "/workspace/123",
  );
});
it("lets an existing account without a display name save other preferences", async () => {
  const fetcher = vi.fn(async (_url: string, init?: RequestInit) => ({
    ok: true,
    status: 200,
    json: async () =>
      init?.method === "POST"
        ? { ok: true }
        : {
            displayName: null,
            email: "old@example.test",
            emailVerifiedAt: null,
            theme: "system",
            timezone: "UTC",
          },
  }));
  vi.stubGlobal("fetch", fetcher);
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
  await screen.findByLabelText("Display name");
  fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  await waitFor(() =>
    expect(fetcher).toHaveBeenCalledWith(
      "/api/auth/profile",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ displayName: null, theme: "system", timezone: "UTC" }),
      }),
    ),
  );
  expect(await screen.findByText("Settings saved.")).toBeTruthy();
});
it("preserves form edits while choosing a theme and saves the selected preference", async () => {
  const profile = {
    displayName: "Alex",
    email: "alex@example.test",
    theme: "system",
    timezone: "UTC",
    emailVerifiedAt: null,
  };
  const fetcher = vi.fn(async () => ({ ok: true, status: 200, json: async () => profile }));
  vi.stubGlobal("fetch", fetcher);
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
  fireEvent.change(await screen.findByLabelText("Display name"), {
    target: { value: "Alex Morgan" },
  });
  fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
  fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  expect(await screen.findByText("Settings saved.")).toBeTruthy();
  expect(fetcher).toHaveBeenCalledWith(
    "/api/auth/profile",
    expect.objectContaining({
      body: JSON.stringify({ displayName: "Alex Morgan", theme: "dark", timezone: "UTC" }),
    }),
  );
  expect(document.documentElement.dataset.theme).toBe("dark");
  fireEvent.change(screen.getByLabelText("Time zone"), { target: { value: "Europe/London" } });
  expect(screen.queryByText("Settings saved.")).toBeNull();
});
