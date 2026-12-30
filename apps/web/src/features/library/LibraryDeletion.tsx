import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { jsonPost, request, SignedOut } from "../workspace/api/workspace-api";

type Job = { documentId: string; name: string; state: "pending" | "failed" };
type Item = { id: string; displayName: string };

export function LibraryDeletion({
  workspaceId,
  user,
  canEdit,
  item,
  onClose,
  onChanged,
}: {
  workspaceId: string;
  user: string;
  canEdit: boolean;
  item: Item | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const previous = useRef<Job[]>([]);
  const base = `/api/workspaces/${encodeURIComponent(workspaceId)}/documents`;

  useEffect(() => {
    const element = dialog.current;
    if (!item || !element) return;
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    element.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      if (element.open && typeof element.close === "function") element.close();
    };
  }, [item]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    async function load() {
      try {
        const response = await request(`${base}/deletions`, { signal: controller.signal });
        if (!response.ok || response.headers.get("X-MindFlow-User") !== user) throw new Error();
        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error();
        const next = data as Job[];
        const missing = previous.current.filter(
          (old) => !next.some((job) => job.documentId === old.documentId),
        );
        const unresolved: Job[] = [];
        for (const old of missing) {
          const status = await request(`${base}/${encodeURIComponent(old.documentId)}/deletion`, {
            signal: controller.signal,
          });
          if (!status.ok || status.headers.get("X-MindFlow-User") !== user) {
            unresolved.push(old);
            continue;
          }
          const body: unknown = await status.json();
          if (
            active &&
            body &&
            typeof body === "object" &&
            "state" in body &&
            body.state === "complete"
          ) {
            setMessage(`${old.name} was deleted.`);
            onChanged();
          } else {
            unresolved.push(old);
          }
        }
        if (active) {
          previous.current = [...next, ...unresolved];
          setJobs(previous.current);
          setError(unresolved.length ? "Couldn’t check deletion status. Try again." : "");
        }
      } catch (cause) {
        if (!active) return;
        if (cause instanceof SignedOut) navigate("/sign-in", { replace: true });
        else setError("Couldn’t check deletion status. Try again.");
      } finally {
        window.clearTimeout(timer);
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [base, user, navigate, revision, onChanged]);

  useEffect(() => {
    if (!jobs.some((job) => job.state === "pending")) return;
    const timer = window.setTimeout(() => setRevision((value) => value + 1), 5000);
    return () => window.clearTimeout(timer);
  }, [jobs]);

  async function post(id: string, retry: boolean) {
    setBusy(true);
    setError("");
    const controller = new AbortController();
    let timer = 0;
    try {
      const init = jsonPost({});
      const timeout = new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => {
          controller.abort();
          reject(new Error("timeout"));
        }, 15000);
      });
      const response = await Promise.race([
        request(`${base}/${encodeURIComponent(id)}/deletion${retry ? "/retry" : ""}`, {
          ...init,
          signal: controller.signal,
          headers: { ...init.headers, "X-MindFlow-Expected-User": user },
        }),
        timeout,
      ]);
      if (!response.ok || response.headers.get("X-MindFlow-User") !== user) throw new Error();
      const result: unknown = await response.json();
      if (
        !result ||
        typeof result !== "object" ||
        !("state" in result) ||
        !["pending", "failed", "complete"].includes(String(result.state))
      )
        throw new Error();
      if (!retry) {
        if (result.state === "complete")
          setMessage(`${item?.displayName ?? "Document"} was deleted.`);
        else {
          previous.current = [
            ...previous.current.filter((job) => job.documentId !== id),
            {
              documentId: id,
              name: item?.displayName ?? "Document",
              state: result.state === "failed" ? "failed" : "pending",
            },
          ];
          setMessage("");
        }
        onClose();
        onChanged();
      }
      setRevision((value) => value + 1);
    } catch (cause) {
      if (cause instanceof SignedOut) navigate("/sign-in", { replace: true });
      else
        setError("The request may have been accepted. Check deletion status before trying again.");
      setRevision((value) => value + 1);
    } finally {
      window.clearTimeout(timer);
      setBusy(false);
    }
  }
  return (
    <>
      {(message || error || jobs.some((job) => job.state === "failed")) && (
        <div className="library-deletion-feedback" aria-live="polite">
          {message && <p role="status">{message}</p>}
          {error && <p role="alert">{error}</p>}
          {jobs
            .filter((job) => job.state === "failed")
            .map((job) => (
              <div key={job.documentId}>
                <p>{job.name}: Cleanup needs attention.</p>
                {canEdit && job.state === "failed" && (
                  <button
                    type="button"
                    className="library-button"
                    disabled={busy}
                    onClick={() => void post(job.documentId, true)}
                  >
                    Retry cleanup<span className="library-sr-only"> for {job.name}</span>
                  </button>
                )}
              </div>
            ))}
          {error && (
            <button
              type="button"
              className="library-button"
              onClick={() => setRevision((value) => value + 1)}
            >
              Check status
            </button>
          )}
        </div>
      )}
      {item && (
        <dialog
          ref={dialog}
          className="library-edit"
          aria-labelledby="library-delete-title"
          aria-describedby="library-delete-description"
          onCancel={(event) => {
            event.preventDefault();
            if (!busy) onClose();
          }}
        >
          <div className="library-dialog-heading">
            <h3 id="library-delete-title">Delete document?</h3>
          </div>
          <p id="library-delete-description">
            Permanently delete “{item.displayName}” and its source? This cannot be undone. Cleanup
            may take time.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="library-dialog-actions">
            <button type="button" className="library-button" disabled={busy} onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              className="library-button library-danger"
              onClick={() => void post(item.id, false)}
            >
              Delete permanently
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
