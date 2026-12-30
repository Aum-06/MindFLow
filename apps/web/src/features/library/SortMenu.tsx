import { useLayoutEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpDown, Check, ChevronDown } from "lucide-react";

const options = [
  ["uploaded:desc", "Newest first"],
  ["uploaded:asc", "Oldest first"],
  ["name:asc", "Name A–Z"],
  ["name:desc", "Name Z–A"],
  ["modified:desc", "Recently modified"],
  ["modified:asc", "Least recently modified"],
  ["size:desc", "Largest first"],
  ["size:asc", "Smallest first"],
] as const;
export type DocumentSort = (typeof options)[number][0];

export function SortMenu({
  value,
  onChange,
}: {
  value: DocumentSort;
  onChange: (sort: DocumentSort) => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const label = options.find(([key]) => key === value)?.[1];

  useLayoutEffect(() => {
    if (!open) return;
    function position() {
      const popup = menu.current;
      const bounds = trigger.current?.getBoundingClientRect();
      if (!bounds || !popup) return;
      const below = window.innerHeight - bounds.bottom;
      const above = below < popup.scrollHeight + 20 && bounds.top > below;
      popup.classList.toggle("sort-above", above);
      popup.style.maxHeight = Math.max(120, (above ? bounds.top : below) - 18) + "px";
    }
    position();
    window.addEventListener("resize", position);
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function navigate(event: KeyboardEvent) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (!open) {
      setOpen(true);
      return;
    }
    const buttons = menu.current?.querySelectorAll("button");
    if (!buttons?.length) return;
    const index = Array.from(buttons).findIndex((button) => button === document.activeElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? buttons.length - 1
          : (index + (event.key === "ArrowUp" ? -1 : 1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  }
  return (
    <div
      className="library-sort"
      ref={root}
      onKeyDown={navigate}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen(false);
      }}
    >
      <button
        type="button"
        className="mf-secondary sort-trigger"
        ref={trigger}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`Sort documents, ${label}`}
        title={label}
        onClick={() => setOpen(!open)}
      >
        <ArrowUpDown />
        <span>{label}</span>
        <ChevronDown />
      </button>
      {open && (
        <div className="sort-menu" role="menu" aria-label="Sort documents" id={id} ref={menu}>
          <div className="sort-heading" aria-hidden="true">
            Sort by
          </div>
          {options.map(([key, text]) => (
            <button
              key={key}
              type="button"
              role="menuitemradio"
              aria-checked={key === value}
              tabIndex={-1}
              onClick={() => {
                onChange(key);
                close();
              }}
            >
              {text}
              {key === value && <Check />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
