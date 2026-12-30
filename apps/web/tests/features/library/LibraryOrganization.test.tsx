import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { LibraryOrganization } from "../../../src/features/library/LibraryOrganization";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("does not report a timeout after collections load successfully", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => "user" },
      json: async () => ({ collections: [], tags: [] }),
    }),
  );
  render(
    <MemoryRouter>
      <LibraryOrganization
        workspaceId="one"
        user="user"
        canEdit={false}
        collection=""
        tag=""
        onCollection={() => {}}
        onTag={() => {}}
        item={null}
        onClose={() => {}}
        onSaved={() => {}}
      />
    </MemoryRouter>,
  );
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(16000);
  });
  expect(screen.queryByRole("alert")).toBeNull();
});
it("opens and closes the collection management dialog", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => "user" },
      json: async () => ({ collections: [], tags: [] }),
    }),
  );
  render(
    <MemoryRouter>
      <LibraryOrganization
        workspaceId="one"
        user="user"
        canEdit
        collection=""
        tag=""
        onCollection={() => {}}
        onTag={() => {}}
        item={null}
        onClose={() => {}}
        onSaved={() => {}}
      />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Manage collections" }));
  expect(screen.getByRole("dialog", { name: "Manage collections" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog", { name: "Manage collections" })).toBeNull();
});
it("browses collections and saves a document's memberships", async () => {
  const fetcher = vi.fn().mockImplementation((_url: string, init: RequestInit) =>
    Promise.resolve({
      ok: true,
      status: 200,
      headers: { get: () => "user" },
      json: async () =>
        init.method === "PATCH"
          ? {}
          : { collections: [{ id: "c", name: "Research" }], tags: [{ id: "t", name: "Ideas" }] },
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const choose = vi.fn();
  const saved = vi.fn();
  render(
    <MemoryRouter>
      <LibraryOrganization
        workspaceId="one"
        user="user"
        canEdit
        collection=""
        tag=""
        onCollection={choose}
        onTag={() => {}}
        item={{
          id: "doc",
          displayName: "Old",
          updatedAt: "2026-12-29T00:00:00.000Z",
          collections: [],
          tags: [],
        }}
        onClose={() => {}}
        onSaved={saved}
      />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Research" }));
  expect(choose).toHaveBeenCalledWith("c");
  fireEvent.change(screen.getByLabelText("Document name"), { target: { value: "New" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Research" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Ideas" }));
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(saved).toHaveBeenCalled());
  const call = fetcher.mock.calls.find((entry) => entry[1]?.method === "PATCH");
  expect(JSON.parse(call![1].body as string)).toEqual({
    name: "New",
    collections: ["c"],
    tags: ["t"],
    expectedUpdatedAt: "2026-12-29T00:00:00.000Z",
  });
  expect(call![1].headers).toMatchObject({ "X-MindFlow-Expected-User": "user" });
});

it("keeps the current editor open while a save is pending", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((_url: string, init: RequestInit) =>
      init.method === "PATCH"
        ? new Promise(() => {})
        : Promise.resolve({
            ok: true,
            status: 200,
            headers: { get: () => "user" },
            json: async () => ({ collections: [], tags: [] }),
          }),
    ),
  );
  const close = vi.fn();
  render(
    <MemoryRouter>
      <LibraryOrganization
        workspaceId="one"
        user="user"
        canEdit
        collection=""
        tag=""
        onCollection={() => {}}
        onTag={() => {}}
        item={{ id: "doc", displayName: "Old", updatedAt: "2026-12-29T00:00:00.000Z" }}
        onClose={close}
        onSaved={() => {}}
      />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Save changes" }));
  expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
  expect(close).not.toHaveBeenCalled();
});
