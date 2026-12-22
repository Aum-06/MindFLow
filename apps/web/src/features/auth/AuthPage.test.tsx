import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthPage } from "./AuthPage";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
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

describe("authentication screens", () => {
  it("shows registration guidance, toggles password visibility, and offers sign-in after registration", async () => {
    const fetchMock = vi.fn(async (url: string) => ({
      ok: url.endsWith("/register"),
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
    const password = screen.getByLabelText("Password") as HTMLInputElement;
    expect(password.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");
    fireEvent.change(email, { target: { value: "test@example.test" } });
    fireEvent.change(password, { target: { value: "a long test passphrase" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByRole("heading", { name: "Sign in to MindFlow" });
    expect(screen.getByRole("status").textContent).toContain("you can sign in");
    expect((screen.getByLabelText("Password") as HTMLInputElement).type).toBe("password");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/register",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
