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
it("sends search, type, and sort to the server and distinguishes no matches", async () => {
  const fetcher = vi.fn().mockResolvedValue(ok([]));
  vi.stubGlobal("fetch", fetcher);
  render(
    <MemoryRouter>
      <Library workspaceId="one" user="user" />
    </MemoryRouter>,
  );
  await screen.findByText("No documents yet");
  fireEvent.change(screen.getByLabelText("Search by name"), { target: { value: "notes" } });
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  fireEvent.change(screen.getByLabelText("File type"), { target: { value: "TXT" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  fireEvent.click(screen.getByRole("button", { name: "Sort documents, Newest first" }));
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Name A–Z" }));
  expect(await screen.findByText("No matching documents")).toBeTruthy();
  await waitFor(() =>
    expect(
      fetcher.mock.calls.some(
        (call) =>
          String(call[0]).includes("search=notes") &&
          String(call[0]).includes("type=TXT") &&
          String(call[0]).includes("sort=name") &&
          String(call[0]).includes("direction=asc"),
      ),
    ).toBe(true),
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear search and filters" }));
  expect(await screen.findByText("No documents yet")).toBeTruthy();
});

it("confirms deletion, preserves the document on cancel, and hides pending cleanup", async () => {
  let deleted = false;
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/organization")) return ok({ collections: [], tags: [] });
    if (url.endsWith("/deletions"))
      return ok(deleted ? [{ documentId: "doc", name: "Notes.txt", state: "pending" }] : []);
    if (url.endsWith("/doc/deletion") && init?.method === "POST") {
      deleted = true;
      return ok({ state: "pending" });
    }
    return ok(
      deleted
        ? []
        : [
            {
              id: "doc",
              displayName: "Notes.txt",
              sourceType: "TXT",
              byteSize: "10",
              createdAt: "2026-01-01",
              updatedAt: "2026-01-01",
            },
          ],
    );
  });
  vi.stubGlobal("fetch", fetcher);
  render(
    <MemoryRouter>
      <Library workspaceId="one" user="user" canUpload />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Actions for Notes.txt" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(screen.getByRole("dialog", { name: "Delete document?" }).textContent).toContain(
    "Notes.txt",
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.getByText("Notes.txt")).toBeTruthy();
  expect(fetcher.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: "Actions for Notes.txt" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete permanently" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(await screen.findByText("No documents yet")).toBeTruthy();
  expect(screen.queryByText(/Cleanup pending/)).toBeNull();
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
});

it("shows the workspace title, compact file size and collections without editing controls for viewers", async () => {
  const label = { id: "research", name: "Research" };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/organization")) return ok({ collections: [label], tags: [] });
      if (url.endsWith("/deletions")) return ok([]);
      return ok([
        {
          id: "doc",
          displayName: "Interview notes",
          sourceType: "PDF",
          byteSize: "153600",
          collections: [label],
          createdAt: "2026-01-01",
        },
      ]);
    }),
  );
  render(
    <MemoryRouter>
      <Library workspaceId="one" workspaceTitle={<h1>Studio</h1>} user="user" />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { name: "Studio" })).toBeTruthy();
  expect(await screen.findByText("150 KB")).toBeTruthy();
  expect(
    screen.getByRole("group", { name: "Collections and tags for Interview notes" }).textContent,
  ).toBe("Research");
  fireEvent.click(await screen.findByRole("button", { name: "Research" }));
  expect(await screen.findByRole("heading", { name: "Research" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Upload files" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Manage collections" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Actions for/ })).toBeNull();
});
