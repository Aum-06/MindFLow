import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { UploadPanel } from "../../../src/features/library/UploadPanel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("creates a batch and reports the stored result after transfer", async () => {
  const onUploaded = vi.fn();
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: () => "user" },
    json: async () => ({
      id: "batch",
      files: [{ id: "slot", position: 0, state: "pending", error: null }],
    }),
  });
  vi.stubGlobal("fetch", fetchMock);
  class FakeRequest {
    upload = { onprogress: null, onload: null };
    status = 200;
    responseText = JSON.stringify({ state: "stored", documentId: "document" });
    onload: (() => void) | null = null;
    onloadend: (() => void) | null = null;
    open() {}
    setRequestHeader() {}
    getResponseHeader() {
      return "user";
    }
    send() {
      queueMicrotask(() => {
        this.onload?.();
        this.onloadend?.();
      });
    }
    abort() {}
  }
  vi.stubGlobal("XMLHttpRequest", FakeRequest);
  render(
    <MemoryRouter>
      <UploadPanel workspaceId="workspace" user="user" onUploaded={onUploaded} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Upload files" }));
  fireEvent.change(screen.getByLabelText("Choose files"), {
    target: { files: [new File(["hello"], "note.txt")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Upload selected files" }));
  expect(await screen.findByText(/Uploaded/)).toBeTruthy();
  await waitFor(() => expect(onUploaded).toHaveBeenCalledOnce());
  expect(fetchMock).toHaveBeenCalledOnce();
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({
    files: [{ name: "note.txt", size: 5 }],
  });
});

it("rejects an oversized selection and never sends it", () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  render(
    <MemoryRouter>
      <UploadPanel workspaceId="workspace" user="user" onUploaded={() => {}} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Upload files" }));
  const files = Array.from({ length: 11 }, (_, index) => new File(["x"], `file${index}.txt`));
  fireEvent.change(screen.getByLabelText("Choose files"), { target: { files } });
  expect(screen.getByRole("alert").textContent).toContain("up to 10");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("keeps a transfer running when its dialog is hidden and aborts it on workspace unmount", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => "user" },
      json: async () => ({
        id: "batch",
        files: [{ id: "slot", position: 0, state: "pending", error: null }],
      }),
    }),
  );
  const abort = vi.fn();
  class PendingRequest {
    upload = {};
    open() {}
    setRequestHeader() {}
    send() {}
    abort() {
      abort();
    }
  }
  vi.stubGlobal("XMLHttpRequest", PendingRequest);
  const view = render(
    <MemoryRouter>
      <UploadPanel workspaceId="workspace" user="user" onUploaded={() => {}} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Upload files" }));
  fireEvent.change(screen.getByLabelText("Choose files"), {
    target: { files: [new File(["x"], "note.txt")] },
  });
  const start = screen.getByRole("button", { name: "Upload selected files" });
  start.focus();
  fireEvent.click(start);
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Hide upload" }));
  await waitFor(() =>
    expect(screen.getByRole("progressbar", { name: "Uploading note.txt" })).toBeTruthy(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Hide upload" }));
  expect(screen.queryByRole("dialog", { name: "Upload files" })).toBeNull();
  expect(abort).not.toHaveBeenCalled();

  const trigger = screen.getByRole("button", { name: "Upload files" });
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  fireEvent.click(trigger);
  expect(screen.getByRole("progressbar", { name: "Uploading note.txt" })).toBeTruthy();

  view.unmount();
  expect(abort).toHaveBeenCalledOnce();
});

it("continues a mixed batch after a synchronous transfer failure without creating another batch", async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: () => "user" },
    json: async () => ({
      id: "batch",
      files: [
        { id: "slot1", position: 0, state: "pending", error: null },
        { id: "slot2", position: 1, state: "pending", error: null },
      ],
    }),
  });
  vi.stubGlobal("fetch", fetchMock);
  let count = 0;
  class MixedRequest {
    upload = {};
    status = 200;
    responseText = JSON.stringify({ state: "stored", documentId: "document" });
    onload: (() => void) | null = null;
    onloadend: (() => void) | null = null;
    open() {}
    setRequestHeader() {}
    getResponseHeader() {
      return "user";
    }
    send() {
      if (++count === 2) throw new Error("send failed");
      queueMicrotask(() => {
        this.onload?.();
        this.onloadend?.();
      });
    }
    abort() {}
  }
  vi.stubGlobal("XMLHttpRequest", MixedRequest);
  render(
    <MemoryRouter>
      <UploadPanel workspaceId="workspace" user="user" onUploaded={() => {}} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Upload files" }));
  fireEvent.change(screen.getByLabelText("Choose files"), {
    target: { files: [new File(["a"], "one.txt"), new File(["b"], "two.txt")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Upload selected files" }));
  expect(await screen.findByText(/1 bytes · Uploaded/)).toBeTruthy();
  expect(await screen.findByText(/1 bytes · Checking upload/)).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledOnce();
});

it("treats lost upload access as non-retryable", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => "user" },
      json: async () => ({
        id: "batch",
        files: [{ id: "slot", position: 0, state: "pending", error: null }],
      }),
    }),
  );
  class DeniedRequest {
    upload = {};
    status = 404;
    responseText = "{}";
    onload: (() => void) | null = null;
    onloadend: (() => void) | null = null;
    open() {}
    setRequestHeader() {}
    getResponseHeader() {
      return "user";
    }
    send() {
      queueMicrotask(() => {
        this.onload?.();
        this.onloadend?.();
      });
    }
    abort() {}
  }
  vi.stubGlobal("XMLHttpRequest", DeniedRequest);
  render(
    <MemoryRouter>
      <UploadPanel workspaceId="workspace" user="user" onUploaded={() => {}} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Upload files" }));
  fireEvent.change(screen.getByLabelText("Choose files"), {
    target: { files: [new File(["x"], "note.txt")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Upload selected files" }));
  expect(await screen.findByText(/no longer upload/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Retry/ })).toBeNull();
});

it("announces when an uncertain upload is confirmed by status polling", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => "user" },
        json: async () => ({
          id: "batch",
          files: [{ id: "slot", position: 0, state: "pending", error: null }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => "user" },
        json: async () => ({
          id: "batch",
          files: [{ id: "slot", position: 0, state: "stored", error: null }],
        }),
      }),
  );
  class UncertainRequest {
    upload = {};
    onerror: (() => void) | null = null;
    open() {}
    setRequestHeader() {}
    send() {
      queueMicrotask(() => this.onerror?.());
    }
    abort() {}
  }
  vi.stubGlobal("XMLHttpRequest", UncertainRequest);
  render(
    <MemoryRouter>
      <UploadPanel workspaceId="workspace" user="user" onUploaded={() => {}} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Upload files" }));
  fireEvent.change(screen.getByLabelText("Choose files"), {
    target: { files: [new File(["x"], "note.txt")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Upload selected files" }));
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000);
  });
  expect(screen.getByText("1 uploaded.")).toBeTruthy();
});

it("does not offer retry when a status check reports lost upload permission", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => "user" },
        json: async () => ({
          id: "batch",
          files: [{ id: "slot", position: 0, state: "pending", error: null }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => "user" },
        json: async () => ({
          id: "batch",
          files: [
            { id: "slot", position: 0, state: "rejected", error: "UPLOAD_PERMISSION_REVOKED" },
          ],
        }),
      }),
  );
  class PendingRequest {
    upload = {};
    onerror: (() => void) | null = null;
    open() {}
    setRequestHeader() {}
    send() {
      queueMicrotask(() => this.onerror?.());
    }
    abort() {}
  }
  vi.stubGlobal("XMLHttpRequest", PendingRequest);
  render(
    <MemoryRouter>
      <UploadPanel workspaceId="workspace" user="user" onUploaded={() => {}} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Upload files" }));
  fireEvent.change(screen.getByLabelText("Choose files"), {
    target: { files: [new File(["x"], "note.txt")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Upload selected files" }));
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000);
  });
  expect(screen.getByText(/no longer upload/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Retry/ })).toBeNull();
});
