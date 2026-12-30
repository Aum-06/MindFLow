import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import type { Workspace } from "../types";

export function WorkspacePicker({ items }: { items: Workspace[] }) {
  return (
    <section className="workspace-grid" aria-label="Available workspaces">
      {items.map((item) => (
        <Link
          key={item.id}
          className="workspace-choice"
          to={`/workspace/${encodeURIComponent(item.id)}`}
        >
          <span className="mf-tile-icon" aria-hidden="true">
            {Array.from(item.name.trim())[0]?.toLocaleUpperCase() || "✦"}
          </span>
          <span className="workspace-choice-content">
            <strong>{item.name}</strong>
            {item.description && <small>{item.description}</small>}
          </span>
          <span className="workspace-choice-arrow" aria-hidden="true">
            <ChevronRight />
          </span>
        </Link>
      ))}
    </section>
  );
}
