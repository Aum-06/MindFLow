import { useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, FolderPlus, Menu, MousePointer2, Plus, Search, Upload, X } from "lucide-react";
import { SortMenu, type DocumentSort } from "../../library/SortMenu";
import { Brand } from "../../../shared/Brand";
import { FileBadge } from "../../../shared/FileBadge";
import {
  LibraryFrame,
  LibraryNavigation,
  LibraryHeader,
  LibrarySearch,
  DocumentRow,
} from "../../library/LibraryView";

const samples = [
  {
    name: "Product roadmap",
    type: "PDF",
    collection: "Projects",
    size: "2.4 MB",
    sizeKB: 2458,
    modified: 3,
  },
  {
    name: "User interview notes",
    type: "DOCX",
    collection: "Research",
    size: "148 KB",
    sizeKB: 148,
    modified: 5,
  },
  {
    name: "Design guidelines",
    type: "Markdown",
    collection: "Projects",
    size: "32 KB",
    sizeKB: 32,
    modified: 2,
  },
  {
    name: "Reading list",
    type: "TXT",
    collection: "Personal",
    size: "8 KB",
    sizeKB: 8,
    modified: 1,
  },
  {
    name: "Market research",
    type: "PDF",
    collection: "Research",
    size: "1.6 MB",
    sizeKB: 1638,
    modified: 4,
  },
];
const collections = [...new Set(samples.map((item) => item.collection))].map((name) => ({
  id: name,
  name,
}));

function SampleLibrary() {
  const [collection, setCollection] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<DocumentSort>("uploaded:desc");
  const matches = samples.filter(
    (item) =>
      (!collection || item.collection === collection) &&
      item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const [field, direction] = sort.split(":");
  matches.sort((a, b) => {
    if (field === "size") return a.sizeKB - b.sizeKB;
    if (field === "modified") return a.modified - b.modified;
    if (field === "name") return a.name.localeCompare(b.name);
    return samples.indexOf(b) - samples.indexOf(a);
  });
  if (direction === "desc") matches.reverse();
  return (
    <LibraryFrame
      demo
      workspace={<h2>My workspace</h2>}
      sidebar={
        <LibraryNavigation
          collections={collections}
          active={collection}
          onSelect={setCollection}
          label="Sample collections"
        />
      }
    >
      <LibraryHeader title={collection || "Documents"} count={matches.length}>
        <span className="sample-label">Interactive demo</span>
      </LibraryHeader>
      <div className="library-toolbar">
        <LibrarySearch label="Search sample documents" value={query} onChange={setQuery} />
        <SortMenu value={sort} onChange={setSort} />
      </div>
      <div aria-live="polite">
        {matches.length ? (
          <ul className="document-list">
            {matches.map((item) => (
              <DocumentRow
                key={item.name}
                name={item.name}
                type={item.type}
                labels={[item.collection]}
                size={item.size}
              />
            ))}
          </ul>
        ) : (
          <div className="sample-empty">
            No matching documents
            <button
              className="mf-secondary"
              onClick={() => {
                setQuery("");
                setCollection("");
                setSort("uploaded:desc");
              }}
            >
              Reset demo
            </button>
          </div>
        )}
      </div>
    </LibraryFrame>
  );
}

const steps = [
  {
    icon: Upload,
    title: "Upload your files",
    copy: "Drop in a PDF, Word document, text file or Markdown note. Add up to ten files at once.",
  },
  {
    icon: FolderPlus,
    title: "Group related work",
    copy: "Create collections for each project. Add a document to several collections without uploading it again.",
  },
  {
    icon: Search,
    title: "Find it again",
    copy: "Search by name or narrow the list by tag, collection and file type.",
  },
];
const questions = [
  [
    "Which files can I upload?",
    "MindFlow supports PDF, DOCX, TXT and Markdown files up to 10 MB each. You can upload up to 10 files at a time.",
  ],
  [
    "Can I separate personal and work documents?",
    "Yes. Create a workspace for each, then use the workspace switcher to move between their libraries. MindFlow remembers your last workspace on this device.",
  ],
  [
    "What’s the difference between a collection and a tag?",
    "A collection is a group you can open from the sidebar. Tags let you filter across collections. A document can belong to multiple collections and have several tags.",
  ],
  [
    "Do I need an account to try MindFlow?",
    "You can search, sort and browse sample documents in the demo above. Create an account to start a workspace and upload your own files.",
  ],
];

export function HomePage() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <main className="mf-app home">
      <header
        className="mf-nav"
        onKeyDown={(event) => {
          if (open && event.key === "Escape") {
            setOpen(false);
            toggle.current?.focus();
          }
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
      >
        <Brand />
        <nav
          className="home-links"
          id="home-links"
          aria-label="Product"
          data-open={open}
          onClick={() => setOpen(false)}
        >
          <a href="#demo">Product</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
        </nav>
        <nav className="mf-nav-links" aria-label="Account">
          <Link to="/sign-in">Sign in</Link>
          <Link className="mf-btn" to="/sign-up">
            Get started <ArrowRight />
          </Link>
          <button
            ref={toggle}
            className="home-menu"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-controls="home-links"
            aria-expanded={open}
            onClick={() => {
              setOpen(!open);
              if (!open)
                requestAnimationFrame(() =>
                  document.querySelector<HTMLAnchorElement>("#home-links a")?.focus(),
                );
            }}
          >
            {open ? <X /> : <Menu />}
          </button>
        </nav>
      </header>
      <div className="home-stage">
        <section className="hero">
          <div className="hero-files" aria-hidden="true">
            {["PDF", "DOCX", "Markdown", "TXT"].map((type) => (
              <FileBadge key={type} type={type} />
            ))}
          </div>
          <h1>
            All your knowledge,
            <br />
            <em>in one place.</em>
          </h1>
          <p>
            Bring your documents together, organize them into collections, and find what you need in
            seconds.
          </p>
          <div className="hero-actions">
            <Link className="mf-btn" to="/sign-up">
              Get started <ArrowRight />
            </Link>
            <a className="mf-secondary" href="#demo">
              <MousePointer2 />
              Try the demo
            </a>
          </div>
        </section>
        <SampleLibrary />
      </div>
      <section className="home-info" id="how">
        <h2>How it works</h2>
        <div>
          {steps.map(({ icon: Icon, title, copy }) => (
            <article key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="home-info" id="faq">
        <h2>Frequently asked questions</h2>
        {questions.map(([title, copy]) => (
          <details key={title}>
            <summary>
              {title}
              <Plus />
            </summary>
            <p>{copy}</p>
          </details>
        ))}
      </section>
      <footer className="mf-nav">
        <Brand />
        <Link className="mf-btn" to="/sign-up">
          Create account <ArrowRight />
        </Link>
      </footer>
    </main>
  );
}
