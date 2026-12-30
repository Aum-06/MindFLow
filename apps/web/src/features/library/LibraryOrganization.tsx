import { useEffect, useRef, useState } from "react";
import { Files, Folder, Layers } from "lucide-react";
import { useNavigate } from "react-router";
import { jsonPost, request, SignedOut } from "../workspace/api/workspace-api";

export type Label = { id: string; name: string };
type Item = {
  id: string;
  displayName: string;
  updatedAt: string;
  collections?: Label[];
  tags?: Label[];
};

export function LibraryOrganization({
  workspaceId,
  user,
  canEdit,
  collection,
  onCollection,
  item,
  onClose,
  onSaved,
  onTagsLoaded,
  onCollectionsLoaded,
}: {
  workspaceId: string;
  user: string;
  canEdit: boolean;
  collection: string;
  tag: string;
  onCollection: (id: string) => void;
  onTag: (id: string) => void;
  item: Item | null;
  onClose: () => void;
  onSaved: () => void;
  onTagsLoaded?: (labels: Label[]) => void;
  onCollectionsLoaded?: (labels: Label[]) => void;
}) {
  const navigate = useNavigate();
  const [labels, setLabels] = useState<{ collections: Label[]; tags: Label[] } | null>(null);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");
  const [newCollection, setNewCollection] = useState("");
  const [renaming, setRenaming] = useState("");
  const [newTag, setNewTag] = useState("");
  const [name, setName] = useState("");
  const [collections, setCollections] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(
    () => window.matchMedia?.("(min-width: 721px)").matches ?? true,
  );
  useEffect(() => {
    const screen = window.matchMedia?.("(min-width: 721px)");
    const update = () => setBrowseOpen(!!screen?.matches);
    screen?.addEventListener?.("change", update);
    return () => screen?.removeEventListener?.("change", update);
  }, []);
  const dialog = useRef<HTMLDialogElement>(null);
  const manageDialog = useRef<HTMLDialogElement>(null);
  const manageTrigger = useRef<HTMLButtonElement>(null);
  const [managing, setManaging] = useState(false);
  const base = `/api/workspaces/${encodeURIComponent(workspaceId)}/documents`;
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      controller.abort();
      if (active) setError("Couldn’t load collections and tags.");
    }, 15000);
    void (async () => {
      try {
        const response = await request(`${base}/organization`, { signal: controller.signal });
        if (!response.ok || response.headers.get("X-MindFlow-User") !== user) throw new Error();
        const value: unknown = await response.json();
        if (
          !value ||
          typeof value !== "object" ||
          !("collections" in value) ||
          !("tags" in value) ||
          !Array.isArray(value.collections) ||
          !Array.isArray(value.tags)
        )
          throw new Error();
        if (active) {
          setLabels(value as { collections: Label[]; tags: Label[] });
          setError("");
        }
      } catch (cause) {
        if (!active) return;
        if (cause instanceof SignedOut) navigate("/sign-in", { replace: true });
        else setError("Couldn’t load collections and tags.");
      } finally {
        window.clearTimeout(timer);
      }
    })();
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [base, user, reload, navigate]);
  useEffect(() => {
    if (!item) return;
    setName(item.displayName);
    setCollections((item.collections ?? []).map((value) => value.id));
    setTags((item.tags ?? []).map((value) => value.id));
  }, [item]);
  useEffect(() => {
    if (labels) {
      onTagsLoaded?.(labels.tags);
      onCollectionsLoaded?.(labels.collections);
    }
  }, [labels, onTagsLoaded, onCollectionsLoaded]);
  useEffect(() => {
    const media = window.matchMedia?.("(min-width: 721px)");
    if (!media) return;
    const change = (event: MediaQueryListEvent) => setBrowseOpen(event.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (!item || !labels || !element) return;
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    element.querySelector<HTMLInputElement>('input:not([type="checkbox"])')?.focus();
    return () => {
      if (element.open && typeof element.close === "function") element.close();
    };
  }, [item, labels]);
  useEffect(() => {
    const element = manageDialog.current;
    if (!managing || !element) return;
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    return () => {
      if (element.open && typeof element.close === "function") element.close();
    };
  }, [managing]);
  async function write(path: string, method: "POST" | "PATCH", body: object) {
    setBusy(true);
    setError("");
    const controller = new AbortController();
    let timer = 0;
    try {
      const init = jsonPost(body);
      const timeout = new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => {
          controller.abort();
          reject(new Error("timeout"));
        }, 15000);
      });
      const response = await Promise.race([
        request(`${base}${path}`, {
          ...init,
          method,
          signal: controller.signal,
          headers: { ...init.headers, "X-MindFlow-Expected-User": user },
        }),
        timeout,
      ]);
      if (response.headers.get("X-MindFlow-User") !== user) throw new Error();
      if (response.status === 409) {
        const result: unknown = await response.json();
        const code =
          result &&
          typeof result === "object" &&
          "error" in result &&
          result.error &&
          typeof result.error === "object" &&
          "code" in result.error
            ? result.error.code
            : null;
        setError(
          code === "DOCUMENT_CHANGED"
            ? "This document changed. Close and reload before saving."
            : "That name is already used in this workspace.",
        );
        return false;
      }
      if (!response.ok) throw new Error();
      setReload((value) => value + 1);
      return true;
    } catch (cause) {
      if (cause instanceof SignedOut) navigate("/sign-in", { replace: true });
      else setError("The change may have been saved. Reload before trying again.");
      return false;
    } finally {
      setBusy(false);
      window.clearTimeout(timer);
    }
  }
  const toggle = (values: string[], id: string) =>
    values.includes(id) ? values.filter((value) => value !== id) : [...values, id];
  return (
    <aside className="library-organization">
      <details
        open={browseOpen}
        onToggle={(event) => setBrowseOpen(event.currentTarget.open)}
        className="library-browse"
      >
        <summary>Browse collections</summary>
        <nav aria-label="Document library">
          <div className="library-sidebar-title">
            <Layers /> Library
          </div>
          <button type="button" aria-current={!collection} onClick={() => onCollection("")}>
            <Files /> All documents
          </button>
          <div className="library-collection-heading">
            <strong>Collections</strong>
            {canEdit && labels && (
              <button
                type="button"
                aria-label="Manage collections"
                aria-haspopup="dialog"
                ref={manageTrigger}
                className="library-manage"
                onClick={() => setManaging(true)}
              >
                Manage<span className="library-sr-only"> collections</span>
              </button>
            )}
          </div>
          {labels?.collections.length === 0 && (
            <p className="library-sidebar-note">No collections yet</p>
          )}
          {labels && labels.collections.length > 0 && (
            <ul className="library-collection-nav">
              {labels.collections.map((value) => (
                <li key={value.id}>
                  <button
                    type="button"
                    aria-current={collection === value.id}
                    onClick={() => onCollection(value.id)}
                  >
                    <Folder /> {value.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </details>
      {error && !managing && (!item || !labels) && (
        <div role="alert">
          {error}{" "}
          <button
            type="button"
            className="library-button"
            onClick={() => setReload((value) => value + 1)}
          >
            Retry
          </button>
        </div>
      )}
      {canEdit && labels && managing && (
        <dialog
          ref={manageDialog}
          className="library-edit"
          aria-labelledby="library-manage-title"
          onCancel={(event) => {
            event.preventDefault();
            if (!busy) {
              setManaging(false);
              manageTrigger.current?.focus();
            }
          }}
        >
          <div className="library-dialog-heading">
            <h3 id="library-manage-title">Manage collections</h3>
          </div>
          {error && (
            <p className="library-dialog-error" role="alert">
              {error}
            </p>
          )}
          <ul className="library-collection-list">
            {labels.collections.map((value) => (
              <li key={value.id}>
                <span>{value.name}</span>
                <button
                  type="button"
                  className="library-button"
                  disabled={busy}
                  onClick={() => {
                    setRenaming(value.id);
                    setNewCollection(value.name);
                  }}
                >
                  Rename<span className="library-sr-only"> {value.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <form
            className="library-inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              void write(
                renaming ? `/collections/${renaming}` : "/collections",
                renaming ? "PATCH" : "POST",
                { name: newCollection },
              ).then((ok) => {
                if (ok) {
                  setNewCollection("");
                  setRenaming("");
                }
              });
            }}
          >
            <label>
              {renaming ? "Rename collection" : "New collection"}
              <input
                value={newCollection}
                onChange={(event) => setNewCollection(event.target.value)}
                maxLength={255}
                required
              />
            </label>
            <button className="mf-btn library-primary" disabled={busy}>
              {renaming ? "Save name" : "Create collection"}
            </button>
          </form>
          <form
            className="library-inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              void write("/tags", "POST", { name: newTag }).then((ok) => {
                if (ok) setNewTag("");
              });
            }}
          >
            <label>
              New tag
              <input
                value={newTag}
                onChange={(event) => setNewTag(event.target.value)}
                maxLength={255}
                required
              />
            </label>
            <button className="library-button" disabled={busy}>
              Create tag
            </button>
          </form>
          <div className="library-dialog-actions">
            <button
              type="button"
              className="library-button"
              disabled={busy}
              onClick={() => {
                setManaging(false);
                requestAnimationFrame(() => manageTrigger.current?.focus());
              }}
            >
              Done
            </button>
          </div>
        </dialog>
      )}
      {item && labels && (
        <dialog
          ref={dialog}
          aria-label={`Organize ${item.displayName}`}
          className="library-edit"
          onCancel={(event) => {
            event.preventDefault();
            if (!busy) onClose();
          }}
        >
          <div className="library-dialog-heading">
            <h3>Organize document</h3>
          </div>
          {error && (
            <p className="library-dialog-error" role="alert">
              {error}
            </p>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void write(`/${item.id}`, "PATCH", {
                name,
                collections,
                tags,
                expectedUpdatedAt: item.updatedAt,
              }).then((ok) => {
                if (ok) {
                  onClose();
                  onSaved();
                }
              });
            }}
          >
            <label>
              Document name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={255}
                required
              />
            </label>
            <fieldset>
              <legend>Collections</legend>
              {labels.collections.length === 0 && <p>No collections yet.</p>}
              {labels.collections.map((value) => (
                <label key={value.id}>
                  <input
                    type="checkbox"
                    checked={collections.includes(value.id)}
                    onChange={() => setCollections(toggle(collections, value.id))}
                  />
                  {value.name}
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend>Tags</legend>
              {labels.tags.length === 0 && <p>No tags yet.</p>}
              {labels.tags.map((value) => (
                <label key={value.id}>
                  <input
                    type="checkbox"
                    checked={tags.includes(value.id)}
                    onChange={() => setTags(toggle(tags, value.id))}
                  />
                  {value.name}
                </label>
              ))}
            </fieldset>
            <div className="library-dialog-actions">
              <button className="library-button" type="button" disabled={busy} onClick={onClose}>
                Cancel
              </button>
              <button className="mf-btn library-primary" disabled={busy}>
                Save changes
              </button>
            </div>
          </form>
        </dialog>
      )}
    </aside>
  );
}
