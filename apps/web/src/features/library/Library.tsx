import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { request, SignedOut } from "../workspace/api/workspace-api";
import { UploadPanel } from "./UploadPanel";
import "./library.css";

type Document = {
  id: string;
  displayName: string;
  sourceType: string;
  byteSize: string;
  createdAt: string;
};

export function Library({
  workspaceId,
  user,
  canUpload = false,
}: {
  workspaceId: string;
  user: string;
  canUpload?: boolean;
}) {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<Document[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error" | "missing">("loading");
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const loading = useRef<HTMLDivElement>(null);
  const retryFocus = useRef(false);
  useLayoutEffect(() => {
    if (!retryFocus.current) return;
    if (state === "loading") loading.current?.focus();
    else {
      if (document.activeElement === loading.current || document.activeElement === document.body)
        heading.current?.focus();
      retryFocus.current = false;
    }
  }, [state]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (active) {
        active = false;
        controller.abort();
        setState("error");
      }
    }, 15000);
    setDocuments(null);
    setState("loading");
    void (async () => {
      try {
        const response = await request(
          `/api/workspaces/${encodeURIComponent(workspaceId)}/documents`,
          { signal: controller.signal },
        );
        if (!active) return;
        if (response.status === 404) {
          setState("missing");
          return;
        }
        if (!response.ok || response.headers.get("X-MindFlow-User") !== user)
          throw new Error("Library unavailable");
        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error("Invalid library");
        if (active) {
          setDocuments(data as Document[]);
          setState("ready");
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof SignedOut) navigate("/sign-in", { replace: true });
        else setState("error");
      } finally {
        window.clearTimeout(timer);
      }
    })();
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [workspaceId, user, attempt, navigate]);
  return (
    <section className="workspace-card library" aria-labelledby="library-title">
      <header className="library-header">
        <span className="mf-tile-icon" aria-hidden="true">
          ▤
        </span>
        <h2 id="library-title" tabIndex={-1} ref={heading}>
          Documents
        </h2>
        {state === "ready" && (
          <span className="library-count">{documents?.length ?? 0} documents</span>
        )}
      </header>
      {state !== "missing" && canUpload && (
        <UploadPanel
          workspaceId={workspaceId}
          user={user}
          onUploaded={() => setAttempt((n) => n + 1)}
        />
      )}
      <div aria-live="polite">
        {state === "loading" && (
          <div className="library-loading" role="status" tabIndex={-1} ref={loading}>
            Loading documents…
          </div>
        )}
        {state === "error" && (
          <div className="library-state">
            <span className="mf-tile-icon" aria-hidden="true">
              !
            </span>
            <h3>Couldn’t load documents</h3>
            <p>Check your connection and try again.</p>
            <button
              className="mf-btn"
              onClick={() => {
                retryFocus.current = true;
                setState("loading");
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </button>
          </div>
        )}
        {state === "missing" && (
          <div className="library-state">
            <p role="alert">This workspace may no longer be available to you.</p>
          </div>
        )}
        {state === "ready" && documents?.length === 0 && (
          <div className="library-state">
            <span className="mf-tile-icon" aria-hidden="true">
              ▤
            </span>
            <h3>No documents yet</h3>
            <p>Documents added to this workspace will appear here.</p>
          </div>
        )}
        {state === "ready" && !!documents?.length && (
          <ul className="document-list" aria-label="Workspace documents">
            {documents.map((item) => (
              <li className="document-row" key={item.id}>
                <span className="mf-tile-icon document-type" aria-hidden="true">
                  {item.sourceType}
                </span>
                <div className="document-copy">
                  <strong className="document-name">{item.displayName}</strong>
                  <span className="document-meta">
                    {item.sourceType} · {item.byteSize} bytes · Added{" "}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
