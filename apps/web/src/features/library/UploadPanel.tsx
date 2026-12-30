import { Upload, CloudUpload } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { request, SignedOut } from "../workspace/api/workspace-api";

type FileState = "ready" | "uploading" | "checking" | "stored" | "rejected" | "retryable";
type Row = { file: File; state: FileState; message: string; progress: number; slotId?: string };
type ServerFile = { id: string; position: number; state: string; error: string | null };
type Batch = { id: string; files: ServerFile[] };
class AccessLost extends Error {}
class IdentityChanged extends Error {}
const MAX_BYTES = 10_000_000;

function initialRow(file: File): Row {
  let message = "Ready to upload";
  if (!/\.(pdf|docx|txt|md|markdown)$/i.test(file.name))
    message = "Choose a PDF, DOCX, TXT or Markdown file.";
  else if (!file.size) message = "This file is empty.";
  else if (file.size > MAX_BYTES) message = "This file exceeds 10 MB.";
  else if (
    file.name.length > 255 ||
    // Control characters and bidirectional overrides are unsafe in displayed names.
    // eslint-disable-next-line no-control-regex
    /[\x00-\x1f\x7f-\x9f/\\\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(file.name)
  )
    message = "This file name cannot be used.";
  return {
    file,
    state: message === "Ready to upload" ? "ready" : "rejected",
    message,
    progress: 0,
  };
}

export function UploadPanel({
  workspaceId,
  user,
  onUploaded,
}: {
  workspaceId: string;
  user: string;
  onUploaded: () => void;
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [dragging, setDragging] = useState(false);
  const rowsRef = useRef<Row[]>([]);
  const batchRef = useRef<Batch | null>(null);
  const reference = useRef("");
  const picker = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const chooseFiles = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const startButton = useRef<HTMLButtonElement>(null);
  const hideButton = useRef<HTMLButtonElement>(null);
  const live = useRef(true);
  const fetchAbort = useRef(new AbortController());
  const xhr = useRef<XMLHttpRequest | null>(null);
  const poll = useRef<number | undefined>(undefined);
  const busyRef = useRef(false);
  const path = `/api/workspaces/${encodeURIComponent(workspaceId)}/documents/uploads`;

  useEffect(() => {
    live.current = true;
    const controller = new AbortController();
    fetchAbort.current = controller;
    return () => {
      live.current = false;
      controller.abort();
      xhr.current?.abort();
      window.clearTimeout(poll.current);
    };
  }, [workspaceId, user]);
  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    const focusTarget = chooseFiles.current?.disabled ? hideButton.current : chooseFiles.current;
    focusTarget?.focus();
    return () => {
      if (element.open && typeof element.close === "function") element.close();
    };
  }, [open]);
  function closeUpload() {
    setOpen(false);
    setDragging(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  function update(index: number, value: Partial<Row>) {
    if (!live.current || !rowsRef.current[index]) return;
    rowsRef.current = rowsRef.current.map((row, i) => (i === index ? { ...row, ...value } : row));
    setRows(rowsRef.current);
  }
  function select(files: FileList | File[]) {
    if (busyRef.current || !files.length) return;
    if (files.length > 10) {
      setMessage("Choose up to 10 files at a time.");
      return;
    }
    window.clearTimeout(poll.current);
    batchRef.current = null;
    reference.current = `${Date.now()}.${crypto.randomUUID()}`;
    rowsRef.current = Array.from(files, initialRow);
    setRows(rowsRef.current);
    setMessage("");
    setAnnouncement(`${files.length} ${files.length === 1 ? "file" : "files"} selected.`);
  }
  function setPending(value: boolean) {
    busyRef.current = value;
    if (live.current) {
      if (value && document.activeElement === startButton.current) {
        setAnnouncement("Uploading files.");
        hideButton.current?.focus();
      }
      if (
        !value &&
        document.activeElement === startButton.current &&
        !rowsRef.current.some((row) => row.state === "ready")
      )
        hideButton.current?.focus();
      setBusy(value);
    }
  }
  function clearChangedIdentity() {
    live.current = false;
    fetchAbort.current.abort();
    xhr.current?.abort();
    window.clearTimeout(poll.current);
    rowsRef.current = [];
    batchRef.current = null;
    setRows([]);
    navigate("/workspace", { replace: true });
  }
  async function checked(response: Response) {
    const identity = response.headers.get("X-MindFlow-User");
    if (identity && identity !== user) throw new IdentityChanged();
    if (response.status === 409) {
      const body = (await response
        .clone()
        .json()
        .catch(() => null)) as { error?: { code?: string } } | null;
      if (body?.error?.code === "IDENTITY_CHANGED") throw new IdentityChanged();
    }
    if (response.status === 403 || response.status === 404) throw new AccessLost();
    if (!response.ok || identity !== user) throw new Error("Upload unavailable");
    return (await response.json()) as Batch;
  }
  async function batchStatus(): Promise<Batch> {
    if (!batchRef.current) throw new Error("Missing batch");
    return checked(
      await request(`${path}/${encodeURIComponent(batchRef.current.id)}`, {
        signal: fetchAbort.current.signal,
      }),
    );
  }
  function applyStatus(batch: Batch) {
    let uploaded = 0;
    let failed = 0;
    let retryable = 0;
    for (const item of batch.files) {
      const index = rowsRef.current.findIndex((row) => row.slotId === item.id);
      if (index < 0) continue;
      const previous = rowsRef.current[index]!.state;
      if (item.state === "stored") {
        if (previous !== "stored") uploaded++;
        update(index, { state: "stored", message: "Uploaded", progress: 100 });
      } else if (item.state === "deleted") {
        if (previous !== "rejected") failed++;
        update(index, { state: "rejected", message: "This document was deleted." });
      } else if (item.state === "rejected") {
        if (previous !== "rejected") failed++;
        update(index, { state: "rejected", message: errorText(item.error) });
      } else if (item.state === "pending" || item.state === "retryable") {
        if (previous !== "retryable") retryable++;
        update(index, { state: "retryable", message: "Upload interrupted. Try again." });
      } else update(index, { state: "checking", message: "Checking upload" });
    }
    const changes = [
      uploaded ? `${uploaded} uploaded` : "",
      failed ? `${failed} failed` : "",
      retryable ? `${retryable} ready to retry` : "",
    ].filter(Boolean);
    if (changes.length) setAnnouncement(`${changes.join(", ")}.`);
  }
  function errorText(code: string | null) {
    if (code === "EMPTY_FILE") return "This file is empty.";
    if (code === "FILE_TOO_LARGE") return "This file exceeds 10 MB.";
    if (code === "UNSUPPORTED_TYPE") return "Choose a PDF, DOCX, TXT or Markdown file.";
    if (code === "UPLOAD_PERMISSION_REVOKED") return "You can no longer upload to this workspace.";
    if (code === "SIZE_MISMATCH") return "The file size changed. Select it again.";
    return "The file contents could not be accepted.";
  }
  function scheduleCheck() {
    window.clearTimeout(poll.current);
    if (!live.current || !rowsRef.current.some((row) => row.state === "checking")) return;
    poll.current = window.setTimeout(() => {
      void check();
    }, 3000);
  }
  async function check() {
    if (!live.current || busyRef.current || !batchRef.current) {
      scheduleCheck();
      return;
    }
    try {
      const before = rowsRef.current.filter((row) => row.state === "stored").length;
      const batch = await batchStatus();
      if (!live.current) return;
      applyStatus(batch);
      if (rowsRef.current.filter((row) => row.state === "stored").length > before) onUploaded();
      scheduleCheck();
    } catch (error) {
      if (!live.current) return;
      if (error instanceof IdentityChanged) clearChangedIdentity();
      else if (error instanceof SignedOut) navigate("/sign-in", { replace: true });
      else if (error instanceof AccessLost) {
        rowsRef.current.forEach((row, index) => {
          if (row.state === "checking" || row.state === "retryable")
            update(index, { state: "rejected", message: "You can no longer access this upload." });
        });
        setMessage("This upload is no longer available.");
      } else {
        setMessage("Couldn’t check upload. We’ll try again.");
        scheduleCheck();
      }
    }
  }
  function transfer(index: number): Promise<void> {
    const row = rowsRef.current[index];
    const batch = batchRef.current;
    if (!row?.slotId || !batch) return Promise.resolve();
    update(index, { state: "uploading", message: "Uploading", progress: 0 });
    return new Promise((resolve) => {
      try {
        const req = new XMLHttpRequest();
        xhr.current = req;
        req.open(
          "POST",
          `${path}/${encodeURIComponent(batch.id)}/files/${encodeURIComponent(row.slotId!)}`,
        );
        req.timeout = 180_000;
        req.setRequestHeader("Content-Type", "application/octet-stream");
        req.setRequestHeader("X-MindFlow-Request", "1");
        req.setRequestHeader("X-MindFlow-Expected-User", user);
        req.upload.onprogress = (event) => {
          if (event.lengthComputable)
            update(index, {
              progress: Math.min(100, Math.round((event.loaded / event.total) * 100)),
            });
        };
        req.onload = () => {
          if (!live.current) return resolve();
          let body: {
            state?: string;
            documentId?: string;
            error?: { code?: string; message?: string };
          } = {};
          try {
            body = JSON.parse(req.responseText) as typeof body;
          } catch {
            /* Treat an invalid response as uncertain. */
          }
          const identity = req.getResponseHeader("X-MindFlow-User");
          if ((identity && identity !== user) || body.error?.code === "IDENTITY_CHANGED") {
            clearChangedIdentity();
            return resolve();
          }
          if (req.status === 403 || req.status === 404)
            update(index, {
              state: "rejected",
              message: "You can no longer upload to this workspace.",
            });
          else if (identity !== user)
            update(index, { state: "checking", message: "Checking upload" });
          else if (
            req.status === 200 &&
            body.state === "stored" &&
            typeof body.documentId === "string"
          ) {
            update(index, { state: "stored", message: "Uploaded", progress: 100 });
            setAnnouncement(`${row.file.name} uploaded.`);
          } else if (req.status === 409 && body.error?.code === "UPLOAD_CONFLICT") {
            update(index, { state: "rejected", message: "This file changed. Select it again." });
            setAnnouncement(`${row.file.name} needs to be selected again.`);
          } else if (req.status === 413 || req.status === 422 || req.status === 415) {
            update(index, {
              state: "rejected",
              message: body.error?.message || "This file could not be accepted.",
            });
            setAnnouncement(`${row.file.name} could not be uploaded.`);
          } else if (req.status === 410 && body.error?.code === "UPLOAD_DOCUMENT_DELETED")
            update(index, { state: "rejected", message: "This document was deleted." });
          else if (req.status === 410)
            update(index, {
              state: "rejected",
              message: "This upload expired. Select the file again.",
            });
          else update(index, { state: "checking", message: "Checking upload" });
          resolve();
        };
        const uncertain = () => {
          if (live.current) update(index, { state: "checking", message: "Checking upload" });
          resolve();
        };
        req.upload.onload = () =>
          update(index, { state: "checking", message: "Checking upload", progress: 100 });
        req.onerror = uncertain;
        req.ontimeout = uncertain;
        req.onabort = uncertain;
        req.onloadend = () => {
          if (xhr.current === req) xhr.current = null;
        };
        req.send(row.file);
      } catch {
        xhr.current = null;
        update(index, { state: "checking", message: "Checking upload" });
        resolve();
      }
    });
  }
  async function start() {
    if (busyRef.current) return;
    const selected = rowsRef.current
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => row.state === "ready");
    if (!selected.length) return;
    setPending(true);
    setMessage("");
    try {
      if (!batchRef.current) {
        const batch = await checked(
          await request(path, {
            method: "POST",
            signal: fetchAbort.current.signal,
            headers: {
              "Content-Type": "application/json",
              "X-MindFlow-Request": "1",
              "X-MindFlow-Expected-User": user,
              "Idempotency-Key": reference.current,
            },
            body: JSON.stringify({
              files: selected.map(({ row }) => ({ name: row.file.name, size: row.file.size })),
            }),
          }),
        );
        if (!live.current) return;
        if (!Array.isArray(batch.files) || batch.files.length !== selected.length)
          throw new Error("Invalid batch");
        batchRef.current = batch;
        for (const item of batch.files) {
          const target = selected[item.position];
          if (!target) throw new Error("Invalid slot");
          update(target.index, { slotId: item.id });
          if (item.state === "rejected")
            update(target.index, { state: "rejected", message: errorText(item.error) });
          else if (item.state === "deleted")
            update(target.index, { state: "rejected", message: "This document was deleted." });
        }
      }
      for (const { index } of selected)
        if (live.current && rowsRef.current[index]?.state === "ready") await transfer(index);
      if (live.current && rowsRef.current.some((row) => row.state === "stored")) onUploaded();
    } catch (error) {
      if (!live.current) return;
      if (error instanceof IdentityChanged) clearChangedIdentity();
      else if (error instanceof SignedOut) navigate("/sign-in", { replace: true });
      else if (error instanceof AccessLost)
        setMessage("You can no longer upload to this workspace.");
      else setMessage("Couldn’t confirm the upload. Try again to check the same selection.");
    } finally {
      setPending(false);
      scheduleCheck();
    }
  }
  async function retry(index: number) {
    if (busyRef.current || !batchRef.current) return;
    setPending(true);
    try {
      applyStatus(await batchStatus());
      if (rowsRef.current[index]?.state === "retryable") await transfer(index);
      if (rowsRef.current[index]?.state === "stored") onUploaded();
    } catch (error) {
      if (!live.current) return;
      if (error instanceof IdentityChanged) clearChangedIdentity();
      else if (error instanceof SignedOut) navigate("/sign-in", { replace: true });
      else if (error instanceof AccessLost)
        update(index, { state: "rejected", message: "You can no longer access this upload." });
      else update(index, { state: "checking", message: "Checking upload" });
    } finally {
      setPending(false);
      scheduleCheck();
    }
  }
  return (
    <div className="upload-area">
      <button
        type="button"
        className="mf-btn library-primary upload-toggle"
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Upload />
        Upload files
      </button>
      {open && (
        <dialog
          className="library-edit upload-panel"
          ref={dialog}
          aria-labelledby={titleId}
          onCancel={(event) => {
            event.preventDefault();
            closeUpload();
          }}
        >
          <div className="library-dialog-heading">
            <h3 id={titleId}>Upload files</h3>
            <button
              className="library-button library-close"
              type="button"
              aria-label="Close upload"
              onClick={closeUpload}
            >
              ×
            </button>
          </div>
          <input
            ref={picker}
            id="upload-files"
            className="upload-input"
            type="file"
            aria-label="Choose files"
            tabIndex={-1}
            multiple
            accept=".pdf,.docx,.txt,.md,.markdown"
            onChange={(event) => {
              if (event.target.files) select(event.target.files);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            ref={chooseFiles}
            className={`upload-drop${dragging ? " dragging" : ""}`}
            disabled={busy}
            onClick={() => picker.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              select(event.dataTransfer.files);
            }}
            aria-describedby="upload-limits"
          >
            <CloudUpload />
            <strong>Choose files</strong> or drag them here{" "}
            <span id="upload-limits">PDF, DOCX, TXT or Markdown · Up to 10 files, 10 MB each</span>
          </button>
          {message && <p role="alert">{message}</p>}
          {rows.length > 0 && (
            <ul className="upload-list" aria-label="Selected files">
              {rows.map((row, index) => (
                <li className="upload-row" key={`${index}:${row.file.name}`}>
                  <div>
                    <strong>{row.file.name}</strong>
                    <span>
                      {row.file.size.toLocaleString()} bytes · {row.message}
                    </span>
                    {(row.state === "uploading" || row.state === "checking") && (
                      <div className="upload-progress">
                        <div className="upload-progress-label">
                          <span>
                            {row.state === "checking" ? "Confirming upload" : "Uploading"}
                          </span>
                          {row.state === "uploading" && <span>{row.progress}%</span>}
                        </div>
                        <progress
                          max={100}
                          value={row.state === "uploading" ? row.progress : undefined}
                          aria-label={`${row.state === "checking" ? "Confirming" : "Uploading"} ${row.file.name}`}
                        />
                      </div>
                    )}
                  </div>
                  {row.state === "retryable" && (
                    <button
                      type="button"
                      className="library-button"
                      disabled={busy}
                      onClick={() => void retry(index)}
                      aria-label={`Retry ${row.file.name}`}
                    >
                      Retry
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <span className="upload-announcement" aria-live="polite">
            {announcement}
          </span>
          <p className="upload-note">
            Leaving this workspace interrupts transfers. Already uploaded files remain available.
          </p>
          <div className="library-dialog-actions">
            <button ref={hideButton} className="library-button" type="button" onClick={closeUpload}>
              {busy ? "Hide upload" : "Close"}
            </button>
            {(busy || rows.some((row) => row.state === "ready")) && (
              <button
                ref={startButton}
                className="mf-btn library-primary"
                type="button"
                disabled={busy}
                onClick={() => void start()}
              >
                {busy ? "Uploading…" : "Upload selected files"}
              </button>
            )}
          </div>
        </dialog>
      )}
      {!open && (
        <span className="upload-announcement" aria-live="polite">
          {announcement}
        </span>
      )}
    </div>
  );
}
