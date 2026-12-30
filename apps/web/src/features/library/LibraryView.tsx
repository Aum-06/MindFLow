import type { ReactNode, Ref } from "react";
import { Files, Folder, Layers, Search } from "lucide-react";
import { FileBadge } from "../../shared/FileBadge";

export function LibraryFrame({
  workspace,
  sidebar,
  children,
  demo = false,
}: {
  workspace: ReactNode;
  sidebar: ReactNode;
  children: ReactNode;
  demo?: boolean;
}) {
  return (
    <section
      className={demo ? "library sample" : "library"}
      id={demo ? "demo" : undefined}
      tabIndex={demo ? -1 : undefined}
      aria-label={demo ? "Interactive sample workspace" : undefined}
      aria-labelledby={demo ? undefined : "library-title"}
    >
      <aside className="library-organization">
        <div className="library-workspace">
          <Layers />
          {workspace}
        </div>
        {sidebar}
      </aside>
      <div className="library-content">{children}</div>
    </section>
  );
}

export function LibraryNavigation({
  collections,
  active,
  onSelect,
  manage,
  label = "Document library",
}: {
  collections?: { id: string; name: string }[];
  active: string;
  onSelect: (id: string) => void;
  manage?: ReactNode;
  label?: string;
}) {
  return (
    <nav className="library-nav" aria-label={label}>
      <button type="button" aria-current={!active} onClick={() => onSelect("")}>
        <Files /> All documents
      </button>
      <div className="library-collection-heading">
        <strong>Collections</strong>
        {manage}
      </div>
      {collections?.length === 0 && <p className="library-sidebar-note">No collections yet</p>}
      {collections?.map(({ id, name }) => (
        <button key={id} type="button" aria-current={id === active} onClick={() => onSelect(id)}>
          <Folder /> {name}
        </button>
      ))}
    </nav>
  );
}

export function LibraryHeader({
  title,
  count,
  heading,
  children,
}: {
  title: string;
  count?: number;
  heading?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}) {
  return (
    <header className="library-header">
      <div className="library-title-group">
        <h2 id="library-title" tabIndex={-1} ref={heading}>
          {title}
        </h2>
        {count !== undefined && <span className="library-count">{count}</span>}
      </div>
      {children}
    </header>
  );
}

export function LibrarySearch({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="library-search">
      <Search />
      <input
        type="search"
        aria-label={label}
        placeholder="Search…"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function DocumentRow({
  name,
  type,
  size,
  added,
  labels,
  children,
}: {
  name: string;
  type: string;
  size: string;
  added?: string;
  labels?: string[];
  children?: ReactNode;
}) {
  const description = added ? `${type} · Added ${added}` : type;
  return (
    <li className="document-row">
      <FileBadge type={type} />
      <div className="document-copy">
        <strong className="document-name" title={description}>
          {name}
        </strong>
        <span className="library-sr-only">{description}</span>
        {!!labels?.length && (
          <div
            className="document-labels"
            aria-label={`Collections and tags for ${name}`}
            role="group"
          >
            {labels.map((text, index) => (
              <span key={index}>{text}</span>
            ))}
          </div>
        )}
      </div>
      <small className="document-size">{size}</small>
      {children}
    </li>
  );
}
