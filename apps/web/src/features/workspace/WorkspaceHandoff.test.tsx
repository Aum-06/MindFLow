import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { WorkspaceHandoff } from "./WorkspaceHandoff";

const item = { id: "123", name: "Ideas", description: null };
const ok = (body: unknown = {}, user = "user-1") => ({
  ok: true,
  status: 200,
  headers: { get: () => user },
  json: async () =>
    body && typeof body === "object" && !Array.isArray(body)
      ? { displayName: null, email: "test@example.test", ...body }
      : body,
});
function show(path = "/workspace") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/workspace" element={<WorkspaceHandoff />} />
        <Route path="/workspace/:id" element={<WorkspaceHandoff />} />
        <Route path="/sign-in" element={<p>Sign-in page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("creates a first workspace and loads its authorized home", async () => {
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/workspaces/first" && init?.method === "POST") return ok(item);
    if (url === "/api/workspaces") return ok([]);
    if (url === "/api/workspaces/123") return ok(item);
    return ok({ theme: "light" });
  });
  vi.stubGlobal("fetch", fetcher);
  show();
  fireEvent.change(await screen.findByLabelText("Workspace name"), { target: { value: "Ideas" } });
  fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
  expect(await screen.findByRole("heading", { name: "Ideas" })).toBeTruthy();
  expect(screen.getByText(/Knowledge features are coming soon/)).toBeTruthy();
  expect(fetcher).toHaveBeenCalledWith("/api/workspaces/123", expect.anything());
});
it("offers existing memberships and opens the selected workspace", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url === "/api/workspaces"
        ? ok([item])
        : url.endsWith("/123")
          ? ok(item)
          : ok({ theme: "light" }),
    ),
  );
  show();
  fireEvent.click(await screen.findByRole("link", { name: "Ideas" }));
  expect(await screen.findByRole("heading", { name: "Ideas" })).toBeTruthy();
});
it("distinguishes a failed list from an empty list and retries", async () => {
  let failed = true;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/workspaces" && failed) {
        failed = false;
        return { ok: false, status: 503 };
      }
      return url === "/api/workspaces" ? ok([]) : ok({ theme: "light" });
    }),
  );
  show();
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.queryByLabelText("Workspace name")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByLabelText("Workspace name")).toBeTruthy();
});
it("does not retry an ambiguous create and preserves input", async () => {
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST" && url === "/api/workspaces/first") throw new Error("offline");
    return url === "/api/workspaces" ? ok([]) : ok({ theme: "light" });
  });
  vi.stubGlobal("fetch", fetcher);
  show();
  const input = (await screen.findByLabelText("Workspace name")) as HTMLInputElement;
  fireEvent.change(input, { target: { value: "Ideas" } });
  fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(input.value).toBe("Ideas");
  expect(
    (screen.getByRole("button", { name: "Create workspace" }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(
    fetcher.mock.calls.filter(
      ([url, init]) => url === "/api/workspaces/first" && init?.method === "POST",
    ),
  ).toHaveLength(1);
});
it("refreshes the chooser when a first-workspace request conflicts", async () => {
  let lists = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/workspaces/first" && init?.method === "POST")
        return { ok: false, status: 409 };
      if (url === "/api/workspaces") return ok(lists++ ? [item] : []);
      return ok({ theme: "light" });
    }),
  );
  show();
  fireEvent.change(await screen.findByLabelText("Workspace name"), { target: { value: "Ideas" } });
  fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
  expect(await screen.findByRole("link", { name: "Ideas" })).toBeTruthy();
});
it("redirects after denied refresh and hides protected content", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false, status: 401 })),
  );
  show("/workspace/123");
  expect(await screen.findByText("Sign-in page")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Ideas" })).toBeNull();
});
it("renews an expired session before listing", async () => {
  let count = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/workspaces" && count++ === 0) return { ok: false, status: 401 };
      return url === "/api/workspaces" ? ok([]) : ok({ theme: "light" });
    }),
  );
  show();
  expect(await screen.findByLabelText("Workspace name")).toBeTruthy();
});
it("shows a non-disclosing recovery for inaccessible detail", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => (url === "/api/auth/profile" ? ok() : { ok: false, status: 404 })),
  );
  show("/workspace/123");
  expect(await screen.findByText("Workspace unavailable.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "View workspaces" })).toBeTruthy();
});
it("offers recovery for a malformed workspace ID", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => (url === "/api/auth/profile" ? ok() : { ok: false, status: 400 })),
  );
  show("/workspace/invalid");
  expect(await screen.findByText("Workspace unavailable.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "View workspaces" })).toBeTruthy();
});
it("signs out and reports failed sign-out", async () => {
  let fail = true;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/auth/logout") return fail ? { ok: false, status: 503 } : ok();
      return url === "/api/workspaces" ? ok([]) : ok({ theme: "light" });
    }),
  );
  show();
  fireEvent.click(await screen.findByLabelText("Profile"));
  fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
  expect(await screen.findByText("Could not sign out. Please try again.")).toBeTruthy();
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByText("Sign-in page")).toBeTruthy();
});
it("saves theme without changing profile fields", async () => {
  const fetcher = vi.fn(async (url: string, init?: RequestInit) =>
    url === "/api/workspaces"
      ? ok([])
      : url === "/api/auth/theme" && init?.method === "POST"
        ? ok()
        : ok({ theme: "light" }),
  );
  vi.stubGlobal("fetch", fetcher);
  show();
  await screen.findByLabelText("Workspace name");
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeTruthy(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));
  await waitFor(() =>
    expect(fetcher).toHaveBeenCalledWith(
      "/api/auth/theme",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ theme: "dark" }) }),
    ),
  );
  expect(await screen.findByRole("button", { name: "Switch to light theme" })).toBeTruthy();
});
it("restores the saved theme on direct workspace entry", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url === "/api/workspaces/123" ? ok(item) : ok({ theme: "dark" }),
    ),
  );
  show("/workspace/123");
  expect(await screen.findByRole("heading", { name: "Ideas" })).toBeTruthy();
  await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
  expect(await screen.findByRole("button", { name: "Switch to light theme" })).toBeTruthy();
});
it("shows a saved display name and initials in the workspace and profile menu", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/workspaces/123") return ok(item);
      if (url === "/api/auth/profile")
        return ok({ displayName: "Alex Morgan", email: "alex@example.test" });
      return ok({ theme: "light" });
    }),
  );
  show("/workspace/123");
  expect(await screen.findByText("Welcome back, Alex Morgan")).toBeTruthy();
  expect(screen.getByLabelText("Profile").textContent).toBe("AM");
  fireEvent.click(screen.getByLabelText("Profile"));
  expect(screen.getByText("alex@example.test")).toBeTruthy();
});
it("leaves protected content if profile renewal proves the session is revoked", async () => {
  let denyProfile!: (response: unknown) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/workspaces/123") return ok(item);
      if (url === "/api/auth/profile")
        return new Promise((resolve) => {
          denyProfile = resolve;
        });
      if (url === "/api/auth/refresh") return { ok: false, status: 401 };
      return ok({ theme: "light" });
    }),
  );
  show("/workspace/123");
  expect(await screen.findByRole("status")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Ideas" })).toBeNull();
  denyProfile({ ok: false, status: 401 });
  expect(await screen.findByText("Sign-in page")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Ideas" })).toBeNull();
});
it("clears the previous account while a new workspace identity is being checked", async () => {
  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/auth/profile")
        return calls++ === 0
          ? ok({ displayName: "Previous Person", email: "old@example.test" })
          : new Promise(() => {});
      if (url.startsWith("/api/workspaces/")) return ok(item);
      return ok({ theme: "light" });
    }),
  );
  render(
    <MemoryRouter initialEntries={["/workspace/123"]}>
      <Link to="/workspace/456">Other workspace</Link>
      <Routes>
        <Route path="/workspace/:id" element={<WorkspaceHandoff />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByText("Welcome back, Previous Person")).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "Other workspace" }));
  expect(await screen.findByRole("status")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Ideas" })).toBeNull();
  expect(screen.queryByText("Welcome back, Previous Person")).toBeNull();
  expect(screen.queryByText("old@example.test")).toBeNull();
});
it("never combines workspace and profile responses from different accounts", async () => {
  let resolveProfile!: (response: unknown) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/workspaces/123") return ok(item, "user-1");
      if (url === "/api/auth/profile")
        return new Promise((resolve) => {
          resolveProfile = resolve;
        });
      return ok({ theme: "light" });
    }),
  );
  show("/workspace/123");
  expect(await screen.findByRole("status")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Ideas" })).toBeNull();
  resolveProfile(ok({ displayName: "Other Person", email: "other@example.test" }, "user-2"));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Ideas" })).toBeNull();
  expect(screen.queryByText("other@example.test")).toBeNull();
});
it("shows a retryable error when the profile cannot be verified", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url === "/api/auth/profile"
        ? { ok: false, status: 503 }
        : url === "/api/workspaces/123"
          ? ok(item)
          : ok({ theme: "light" }),
    ),
  );
  show("/workspace/123");
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Ideas" })).toBeNull();
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});
it("does not show profile identity when a workspace failure has no bound identity", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url === "/api/auth/profile"
        ? ok({ displayName: "Private Person", email: "private@example.test" })
        : { ok: false, status: 503 },
    ),
  );
  show("/workspace/123");
  expect(await screen.findByRole("alert")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Profile"));
  expect(screen.queryByText("Private Person")).toBeNull();
  expect(screen.queryByText("private@example.test")).toBeNull();
});
it("offers retry if profile verification never completes", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url === "/api/auth/profile"
        ? new Promise(() => {})
        : url === "/api/workspaces/123"
          ? ok(item)
          : ok({ theme: "light" }),
    ),
  );
  show("/workspace/123");
  await act(async () => {
    await Promise.resolve();
  });
  expect(screen.queryByRole("heading", { name: "Ideas" })).toBeNull();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15000);
  });
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});
