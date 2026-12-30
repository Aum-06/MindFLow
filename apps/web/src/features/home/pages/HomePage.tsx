import { useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  ArrowUpDown,
  Files,
  Folder,
  FolderPlus,
  Layers,
  Menu,
  MousePointer2,
  Plus,
  Search,
  Upload,
  X,
} from "lucide-react";
import { Brand } from "../../../shared/Brand";
import { FileBadge } from "../../../shared/FileBadge";

const samples = [
  { name: "Product roadmap", type: "PDF", collection: "Projects", size: "2.4 MB" },
  { name: "User interview notes", type: "DOCX", collection: "Research", size: "148 KB" },
  { name: "Design guidelines", type: "Markdown", collection: "Projects", size: "32 KB" },
  { name: "Reading list", type: "TXT", collection: "Personal", size: "8 KB" },
  { name: "Market research", type: "PDF", collection: "Research", size: "1.6 MB" },
];
const collections = [...new Set(samples.map((item) => item.collection))];

function SampleLibrary() {
  const [collection, setCollection] = useState("");
  const [query, setQuery] = useState("");
  const [ascending, setAscending] = useState(false);
  const matches = samples.filter(
    (item) =>
      (!collection || item.collection === collection) &&
      item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  if (ascending) matches.sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className="sample" aria-label="Interactive sample workspace" tabIndex={-1} id="demo">
      <aside>
        <h2>
          <Layers />
          My workspace
        </h2>
        <nav aria-label="Sample collections">
          <button aria-pressed={!collection} onClick={() => setCollection("")}>
            <Files />
            All documents
          </button>
          <strong>Collections</strong>
          {collections.map((name) => (
            <button
              key={name}
              aria-pressed={collection === name}
              onClick={() => setCollection(name)}
            >
              <Folder />
              {name}
            </button>
          ))}
        </nav>
      </aside>
      <div className="sample-main">
        <header>
          <h2>
            {collection || "Documents"} <span>{matches.length}</span>
          </h2>
          <span className="sample-label">Interactive demo</span>
        </header>
        <div className="sample-tools">
          <label>
            <Search />
            <input
              type="search"
              aria-label="Search sample documents"
              placeholder="Search…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <button
            className="mf-secondary"
            onClick={() => setAscending(!ascending)}
            aria-pressed={ascending}
          >
            <ArrowUpDown />
            {ascending ? "Name A–Z" : "Newest first"}
          </button>
        </div>
        <div aria-live="polite">
          {matches.length ? (
            <ul>
              {matches.map((item) => (
                <li key={item.name}>
                  <FileBadge type={item.type} />
                  <strong>{item.name}</strong>
                  <span>{item.collection}</span>
                  <small>{item.size}</small>
                </li>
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
                  setAscending(false);
                }}
              >
                Reset demo
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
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
