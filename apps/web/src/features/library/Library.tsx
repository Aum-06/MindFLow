import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Ellipsis,
  FolderInput,
  FolderOpen,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { FileBadge } from "../../shared/FileBadge";
import { useNavigate } from "react-router";
import { request, SignedOut } from "../workspace/api/workspace-api";
import { UploadPanel } from "./UploadPanel";
import { LibraryOrganization, type Label } from "./LibraryOrganization";
import { LibraryDeletion } from "./LibraryDeletion";
import "./library.css";

type Document = {
  id: string;
  displayName: string;
  sourceType: string;
  byteSize: string;
  createdAt: string;
  updatedAt: string;
  collections?: Label[];
  tags?: Label[];
};

function describeSize(bytes: string) {
  const size = Number(bytes);
  if (size < 1024) return size === 1 ? "1 byte" : `${size} bytes`;
  return size < 1048576 ? `${Math.round(size / 1024)} KB` : `${(size / 1048576).toFixed(1)} MB`;
}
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
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [fileType, setFileType] = useState("");
  const [sort, setSort] = useState("uploaded:desc");
  const [collection, setCollection] = useState("");
  const [tag, setTag] = useState("");
  const [availableTags, setAvailableTags] = useState<Label[]>([]);
  const [availableCollections, setAvailableCollections] = useState<Label[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draftType, setDraftType] = useState("");
  const [draftTag, setDraftTag] = useState("");
  const [editing, setEditing] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState<Document | null>(null);
  const [actionsFor, setActionsFor] = useState("");
  const [loadedOnce, setLoadedOnce] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const loading = useRef<HTMLDivElement>(null);
  const retryFocus = useRef(false);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const filterDialog = useRef<HTMLDialogElement>(null);
  const refreshLibrary = useCallback(() => setAttempt((value) => value + 1), []);
  const activeActions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!actionsFor) return;
    function dismiss(event: Event) {
      if (!activeActions.current?.contains(event.target as Node)) setActionsFor("");
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [actionsFor]);
  const filterCount = Number(Boolean(fileType)) + Number(Boolean(tag));
  const filtered = Boolean(search || fileType || collection || tag);
  function closeFilters() {
    setFiltersOpen(false);
    requestAnimationFrame(() => filterTrigger.current?.focus());
  }
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const element = filterDialog.current;
    if (!filtersOpen || !element) return;
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    element.querySelector<HTMLSelectElement>("select")?.focus();
    return () => {
      if (element.open && typeof element.close === "function") element.close();
    };
  }, [filtersOpen]);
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
    setActionsFor("");
    setDocuments(null);
    setState("loading");
    void (async () => {
      try {
        const [sortField, direction] = sort.split(":");
        const params = new URLSearchParams();
        if (debouncedSearch) params.set("search", debouncedSearch);
        if (fileType) params.set("type", fileType);
        if (collection) params.set("collection", collection);
        if (tag) params.set("tag", tag);
        if (sort !== "uploaded:desc") {
          params.set("sort", sortField!);
          params.set("direction", direction!);
        }
        const query = params.toString();
        const response = await request(
          `/api/workspaces/${encodeURIComponent(workspaceId)}/documents${query ? `?${query}` : ""}`,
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
          setLoadedOnce(true);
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
  }, [workspaceId, user, attempt, navigate, debouncedSearch, fileType, sort, collection, tag]);
  return (
    <section className="library" aria-labelledby="library-title">
      {loadedOnce && state !== "missing" && (
        <LibraryOrganization
          workspaceId={workspaceId}
          user={user}
          canEdit={canUpload}
          collection={collection}
          tag={tag}
          onCollection={setCollection}
          onTag={setTag}
          item={editing}
          onClose={() => {
            setEditing(null);
            requestAnimationFrame(() => {
              if (editTrigger.current?.isConnected) editTrigger.current.focus();
              else heading.current?.focus();
            });
          }}
          onSaved={() => setAttempt((value) => value + 1)}
          onTagsLoaded={setAvailableTags}
          onCollectionsLoaded={setAvailableCollections}
        />
      )}
      <div className="library-content">
        <header className="library-header">
          <div className="library-title-group">
            <h2 id="library-title" tabIndex={-1} ref={heading}>
              {availableCollections.find((value) => value.id === collection)?.name ?? "Documents"}
            </h2>
            {state === "ready" && (
              <span className="library-count">
                {documents?.length ?? 0} {documents?.length === 1 ? "document" : "documents"}
              </span>
            )}
          </div>
          {state !== "missing" && canUpload && (
            <UploadPanel
              workspaceId={workspaceId}
              user={user}
              onUploaded={() => setAttempt((n) => n + 1)}
            />
          )}
        </header>
        {loadedOnce && state !== "missing" && (
          <LibraryDeletion
            workspaceId={workspaceId}
            user={user}
            canEdit={canUpload}
            item={deleting}
            onClose={() => {
              setDeleting(null);
              requestAnimationFrame(() => {
                if (editTrigger.current?.isConnected) editTrigger.current.focus();
                else heading.current?.focus();
              });
            }}
            onChanged={refreshLibrary}
          />
        )}
        <div className="library-toolbar" role="group" aria-label="Library controls">
          <label className="library-search">
            <span className="library-sr-only">Search by name</span>
            <Search className="library-search-icon" />
            <input
              type="search"
              placeholder="Search documents…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="library-button"
            ref={filterTrigger}
            aria-haspopup="dialog"
            aria-expanded={filtersOpen}
            onClick={() => {
              setDraftType(fileType);
              setDraftTag(tag);
              setFiltersOpen(true);
            }}
          >
            <SlidersHorizontal /> Filters
            {filterCount > 0 && <span className="library-filter-count">{filterCount}</span>}
          </button>
          <label>
            <span className="library-sr-only">Sort documents</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="uploaded:desc">Newest first</option>
              <option value="uploaded:asc">Oldest first</option>
              <option value="name:asc">Name A–Z</option>
              <option value="name:desc">Name Z–A</option>
              <option value="modified:desc">Recently modified</option>
              <option value="modified:asc">Least recently modified</option>
              <option value="size:desc">Largest first</option>
              <option value="size:asc">Smallest first</option>
            </select>
          </label>
        </div>
        {filtersOpen && (
          <dialog
            ref={filterDialog}
            className="library-edit"
            aria-labelledby="library-filters-title"
            onCancel={(event) => {
              event.preventDefault();
              closeFilters();
            }}
          >
            <div className="library-dialog-heading">
              <h3 id="library-filters-title">Filters</h3>
              <button
                className="library-button library-close"
                type="button"
                aria-label="Close filters"
                onClick={closeFilters}
              >
                ×
              </button>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setFileType(draftType);
                setTag(draftTag);
                closeFilters();
              }}
            >
              <label>
                File type
                <select value={draftType} onChange={(event) => setDraftType(event.target.value)}>
                  <option value="">All types</option>
                  <option value="PDF">PDF</option>
                  <option value="DOCX">DOCX</option>
                  <option value="TXT">TXT</option>
                  <option value="Markdown">Markdown</option>
                </select>
              </label>
              <label>
                Tag
                <select value={draftTag} onChange={(event) => setDraftTag(event.target.value)}>
                  <option value="">All tags</option>
                  {availableTags.map((value) => (
                    <option key={value.id} value={value.id}>
                      {value.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="library-dialog-actions">
                <button
                  type="button"
                  className="library-button library-reset"
                  onClick={() => {
                    setDraftType("");
                    setDraftTag("");
                  }}
                >
                  Clear filters
                </button>
                <button type="button" className="library-button" onClick={closeFilters}>
                  Cancel
                </button>
                <button type="submit" className="mf-btn library-primary">
                  Apply filters
                </button>
              </div>
            </form>
          </dialog>
        )}
        {filterCount > 0 && (
          <div className="library-active-filters">
            {fileType && (
              <button
                aria-label={`Remove ${fileType} filter`}
                onClick={() => {
                  setFileType("");
                  filterTrigger.current?.focus();
                }}
              >
                {fileType}
                <X />
              </button>
            )}
            {tag && (
              <button
                aria-label="Remove tag filter"
                onClick={() => {
                  setTag("");
                  filterTrigger.current?.focus();
                }}
              >
                #{availableTags.find((entry) => entry.id === tag)?.name ?? "Tag"}
                <X />
              </button>
            )}
          </div>
        )}
        <div className="library-results" aria-live="polite">
          {state === "loading" && (
            <div className="library-loading mf-loading" role="status" tabIndex={-1} ref={loading}>
              Loading documents…
            </div>
          )}
          {state === "error" && (
            <div className="library-state">
              <span className="library-state-icon mf-tile-icon" aria-hidden="true">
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
              <span className="library-state-icon mf-tile-icon" aria-hidden="true">
                {filtered ? <Search /> : <FolderOpen />}
              </span>
              <h3>{filtered ? "No matching documents" : "No documents yet"}</h3>
              <p>
                {filtered
                  ? "Try another search or filter."
                  : canUpload
                    ? "Use Upload files to add a PDF, Word document, text file or Markdown note."
                    : "Documents added to this workspace will appear here."}
              </p>
              {filtered && (
                <button
                  className="library-button"
                  onClick={() => {
                    setSearch("");
                    setCollection("");
                    setFileType("");
                    setTag("");
                  }}
                >
                  Clear search and filters
                </button>
              )}
            </div>
          )}
          {state === "ready" && !!documents?.length && (
            <ul className="document-list" aria-label="Workspace documents">
              {documents.map((item) => (
                <li className="document-row" key={item.id}>
                  <FileBadge type={item.sourceType} />
                  <div className="document-copy">
                    <strong className="document-name">{item.displayName}</strong>
                    <span className="document-meta">
                      {item.sourceType} · {describeSize(item.byteSize)} · Added{" "}
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                    {!!(item.collections?.length || item.tags?.length) && (
                      <ul
                        className="document-labels"
                        aria-label={`Collections and tags for ${item.displayName}`}
                      >
                        {item.collections?.map((label) => (
                          <li key={`collection:${label.id}`}>{label.name}</li>
                        ))}
                        {item.tags?.map((label) => (
                          <li key={`tag:${label.id}`}>#{label.name}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {canUpload && (
                    <div
                      className="library-row-actions"
                      ref={actionsFor === item.id ? activeActions : null}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          setActionsFor("");
                          event.currentTarget.querySelector("button")?.focus();
                        }
                      }}
                    >
                      <button
                        type="button"
                        className="library-button library-more"
                        aria-label={`Actions for ${item.displayName}`}
                        aria-expanded={actionsFor === item.id}
                        onClick={() => setActionsFor(actionsFor === item.id ? "" : item.id)}
                      >
                        <Ellipsis />
                      </button>
                      {actionsFor === item.id && (
                        <div className="library-action-list">
                          <button
                            type="button"
                            className="library-button"
                            onClick={(event) => {
                              editTrigger.current =
                                event.currentTarget
                                  .closest(".library-row-actions")
                                  ?.querySelector("button") ?? null;
                              setEditing(item);
                              setActionsFor("");
                            }}
                          >
                            <FolderInput /> Organize
                          </button>
                          <button
                            type="button"
                            className="library-button library-action-danger"
                            onClick={(event) => {
                              editTrigger.current =
                                event.currentTarget
                                  .closest(".library-row-actions")
                                  ?.querySelector("button") ?? null;
                              setDeleting(item);
                              setActionsFor("");
                            }}
                          >
                            <Trash2 /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
