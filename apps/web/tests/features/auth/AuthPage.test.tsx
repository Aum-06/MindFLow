import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { act } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthPage } from "../../../src/features/auth/pages/AuthPage";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("offers retry when session restoration never completes", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  );
  render(
    <MemoryRouter>
      <AuthPage mode="login" />
    </MemoryRouter>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15000);
  });
  expect(screen.getByRole("alert").textContent).toContain("Could not check your session");
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});
it("stops waiting for a stalled login without automatically resubmitting", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn(async (url: string) =>
    url.endsWith("/login") ? new Promise(() => {}) : { ok: false, status: 401 },
  );
  vi.stubGlobal("fetch", fetcher);
  render(
    <MemoryRouter>
      <AuthPage mode="login" />
    </MemoryRouter>,
  );
  await act(async () => {
    await Promise.resolve();
  });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.test" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15000);
  });
  expect(screen.getByRole("alert").textContent).toContain("couldn't confirm");
  expect((screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement).disabled).toBe(
    false,
  );
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/login"))).toHaveLength(1);
});

it("routes an existing session to the workspace handoff", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ email: "test@example.test" }),
    })),
  );
  render(
    <MemoryRouter initialEntries={["/sign-in"]}>
      <Routes>
        <Route path="/sign-in" element={<AuthPage mode="login" />} />
        <Route path="/workspace" element={<p>Workspace handoff</p>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByText("Workspace handoff")).toBeTruthy();
});

it("routes a successful sign-in to the workspace handoff", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: url.endsWith("/login"),
      status: url.endsWith("/login") ? 200 : 401,
      json: async () => ({ email: "test@example.test" }),
    })),
  );
  render(
    <MemoryRouter initialEntries={["/sign-in"]}>
      <Routes>
        <Route path="/sign-in" element={<AuthPage mode="login" />} />
        <Route path="/workspace" element={<p>Workspace handoff</p>} />
      </Routes>
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect((screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement).disabled).toBe(
      false,
    ),
  );
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.test" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Workspace handoff")).toBeTruthy();
});
it("does not hold successful sign-in for a stalled theme request", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/theme")) return new Promise(() => {});
      return {
        ok: url.endsWith("/login"),
        status: url.endsWith("/login") ? 200 : 401,
        json: async () => ({ email: "test@example.test" }),
      };
    }),
  );
  render(
    <MemoryRouter initialEntries={["/sign-in"]}>
      <Routes>
        <Route path="/sign-in" element={<AuthPage mode="login" />} />
        <Route path="/workspace" element={<p>Workspace handoff</p>} />
      </Routes>
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect((screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement).disabled).toBe(
      false,
    ),
  );
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.test" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Workspace handoff")).toBeTruthy();
});
it("shows a retryable session error rather than assuming an outage means signed out", async () => {
  const fetcher = vi.fn(async () => ({ ok: false, status: 503 }));
  vi.stubGlobal("fetch", fetcher);
  render(
    <MemoryRouter>
      <AuthPage mode="login" />
    </MemoryRouter>,
  );
  expect((await screen.findByRole("alert")).textContent).toContain("Could not check your session");
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  expect((screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement).disabled).toBe(
    true,
  );
  expect(fetcher.mock.calls).toHaveLength(1);
});
it("retains the session outage explanation when switching authentication screens", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false, status: 503 })),
  );
  render(
    <MemoryRouter initialEntries={["/sign-in"]}>
      <Routes>
        <Route path="/sign-in" element={<AuthPage mode="login" />} />
        <Route path="/sign-up" element={<AuthPage mode="register" />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByRole("alert")).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "Create account" }));
  expect((await screen.findByRole("alert")).textContent).toContain("Could not check your session");
  expect(
    (screen.getByRole("button", { name: "Create account" }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});

describe("authentication screens", () => {
  it.each([
    [401, "Invalid email or password."],
    [429, "Too many attempts. Please wait and try again."],
    [503, "The service is unavailable. Please try again."],
  ])("explains sign-in failure for HTTP %s", async (status, expected) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({ ok: false, status: url.endsWith("/login") ? status : 401 })),
    );
    render(
      <MemoryRouter>
        <AuthPage mode="login" />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect((screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement).disabled).toBe(
        false,
      ),
    );
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "test@example.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect((await screen.findByRole("alert")).textContent).toBe(expected);
  });
  it("shows registration guidance, toggles password visibility, and offers sign-in after registration", async () => {
    const fetchMock = vi.fn(async (url: string) => ({
      ok: url.endsWith("/register"),
      status: url.endsWith("/register") ? 202 : 401,
      json: async () => ({}),
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <MemoryRouter initialEntries={["/sign-up"]}>
        <Routes>
          <Route path="/sign-up" element={<AuthPage mode="register" />} />
          <Route path="/sign-in" element={<AuthPage mode="login" />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Create account" }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );
    const email = screen.getByLabelText("Email") as HTMLInputElement;
    const name = screen.getByLabelText("Name") as HTMLInputElement;
    const password = screen.getByLabelText("Password") as HTMLInputElement;
    expect(password.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");
    fireEvent.change(email, { target: { value: "test@example.test" } });
    fireEvent.change(name, { target: { value: "Alex Example" } });
    fireEvent.change(password, { target: { value: "a long test passphrase" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByRole("heading", { name: "Welcome back" });
    expect(screen.getByRole("status").textContent).toContain("you can sign in");
    expect((screen.getByLabelText("Password") as HTMLInputElement).type).toBe("password");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "test@example.test",
          password: "a long test passphrase",
          displayName: "Alex Example",
        }),
      }),
    );
  });
});
