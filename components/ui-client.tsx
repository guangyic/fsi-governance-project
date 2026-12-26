"use client";

// The client-side primitives of the restructure. Import them from "@/components/ui", which re-exports
// them; this file imports nothing from ui.tsx, so the two never form a cycle.
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex]";

/** Opens every closed `<details>` around the element, and the element itself if it is one. */
export function openAncestors(el: Element) {
  for (let d = el.parentElement?.closest("details"); d; d = d.parentElement?.closest("details")) {
    if (!d.open) d.open = true;
  }
  if (el instanceof HTMLDetailsElement && !el.open) el.open = true;
}

function targetOf(hash: string): HTMLElement | null {
  if (!hash || hash === "#") return null;
  let id = hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // Keep the raw id.
  }
  return document.getElementById(id);
}

function reveal(el: HTMLElement) {
  openAncestors(el);
  el.scrollIntoView({ block: "start" });
  const focusTarget = el instanceof HTMLDetailsElement ? (el.querySelector(":scope > summary") as HTMLElement | null) ?? el : el;
  if (!focusTarget.matches(FOCUSABLE)) focusTarget.setAttribute("tabindex", "-1");
  focusTarget.focus({ preventScroll: true });
}

/** True when the element and every `<details>` around it are open. */
function isOpen(el: Element) {
  if (el instanceof HTMLDetailsElement && !el.open) return false;
  for (let d = el.parentElement?.closest("details"); d; d = d.parentElement?.closest("details")) {
    if (!d.open) return false;
  }
  return true;
}

/** How long HashOpener keeps watch over the target after it first reveals it on load. */
const WATCH_MS = 2000;
/** What counts as the reader taking over: HashOpener then leaves the page alone. */
const INTERACTIONS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/**
 * HashOpener: mounted once in the root layout; renders nothing. When the page loads with a `#hash`,
 * when the hash changes, and when a same-page link is followed, it finds the target, opens every
 * `<details>` around it (and the target if it is one), scrolls it into view, and moves focus to it
 * (to the summary when the target is a `<details>`). Deep links into collapsed content keep working.
 * It waits up to 2 seconds for a target that renders late.
 *
 * On load it then keeps watch for 2 more seconds. A page built with `withQuery` first shows its static
 * copy and then swaps in the live one, which replaces the target with a new, closed element. If the
 * target is replaced or closes during the watch, HashOpener reveals it again. The watch ends at the
 * reader's first click, tap, key press, or scroll wheel turn, so it never fights the reader.
 *
 * Accessibility: focus moves to the target, so keyboard and screen reader users continue from there.
 * A target that cannot take focus gets `tabindex="-1"`. Scrolling is instant, so reduced-motion
 * settings are respected.
 */
export function HashOpener() {
  const pathname = usePathname();

  useEffect(() => {
    const onHashChange = () => {
      const el = targetOf(window.location.hash);
      if (el) reveal(el);
    };
    // Next.js links change the address with pushState, which fires no hashchange event.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || !url.hash) return;
      window.setTimeout(() => {
        const el = targetOf(url.hash);
        if (el) reveal(el);
      }, 0);
    };
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick);
    };
  }, []);

  // On load and after every client-side page change.
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;
    let frame = 0;
    let timer = 0;
    let observer: MutationObserver | null = null;
    const stopWatching = () => {
      observer?.disconnect();
      observer = null;
      window.clearTimeout(timer);
      for (const type of INTERACTIONS) window.removeEventListener(type, stopWatching, true);
    };
    // After the first reveal: reveal again if the target is replaced or closes, until the reader acts.
    const watch = (first: HTMLElement) => {
      let current = first;
      observer = new MutationObserver(() => {
        const el = targetOf(hash);
        if (!el || (el === current && isOpen(el))) return;
        current = el;
        reveal(el);
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });
      for (const type of INTERACTIONS) window.addEventListener(type, stopWatching, { capture: true, passive: true });
      timer = window.setTimeout(stopWatching, WATCH_MS);
    };
    const started = performance.now();
    const attempt = () => {
      const el = targetOf(hash);
      if (el) {
        reveal(el);
        watch(el);
      } else if (performance.now() - started < 2000) frame = requestAnimationFrame(attempt);
    };
    frame = requestAnimationFrame(attempt);
    return () => {
      cancelAnimationFrame(frame);
      stopWatching();
    };
  }, [pathname]);

  return null;
}

/**
 * ExpandAll: a button that opens or closes every Disclosure and ExpandableRow inside the element with
 * id `target`. State lives in the page only (no query parameter). The label shows the action: `openLabel`
 * while any item is closed, `closeLabel` once all are open. It follows items that the reader toggles
 * one by one and items that filters add or remove.
 *
 * `scope` limits it to rows (`"rows"`), sections (`"sections"`), or both (`"all"`, the default).
 *
 * Accessibility: a real `<button>` with `aria-controls` naming the container and `aria-expanded`
 * true when every item is open. It renders nothing visible until it has items to act on.
 */
export function ExpandAll({
  target,
  openLabel = "Expand all",
  closeLabel = "Collapse all",
  scope = "all",
  className = "",
  testId = "expand-all",
}: {
  target: string;
  openLabel?: string;
  closeLabel?: string;
  scope?: "all" | "rows" | "sections";
  className?: string;
  testId?: string;
}) {
  const [count, setCount] = useState(0);
  const [allOpen, setAllOpen] = useState(false);
  const selector =
    scope === "rows" ? 'details[data-expandable="row"]' : scope === "sections" ? 'details[data-expandable="section"]' : "details[data-expandable]";

  useEffect(() => {
    const root = document.getElementById(target);
    if (!root) return;
    const sync = () => {
      const items = [...root.querySelectorAll<HTMLDetailsElement>(selector)];
      setCount(items.length);
      setAllOpen(items.length > 0 && items.every((d) => d.open));
    };
    sync();
    // "toggle" does not bubble, but a capturing listener on an ancestor still hears it.
    root.addEventListener("toggle", sync, true);
    const observer = new MutationObserver(sync);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      root.removeEventListener("toggle", sync, true);
      observer.disconnect();
    };
  }, [target, selector]);

  const onClick = () => {
    const root = document.getElementById(target);
    if (!root) return;
    const next = !allOpen;
    root.querySelectorAll<HTMLDetailsElement>(selector).forEach((d) => {
      d.open = next;
    });
    setAllOpen(next);
  };

  return (
    <button
      type="button"
      aria-controls={target}
      aria-expanded={allOpen}
      disabled={count === 0}
      onClick={onClick}
      data-testid={testId}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-line-strong bg-page px-3 py-1.5 text-sm font-medium text-ink hover:bg-raised disabled:invisible pointer-coarse:min-h-11 ${className}`}
    >
      {allOpen ? closeLabel : openLabel}
    </button>
  );
}

/**
 * SearchBox: the one search field of a list page (the control library and each framework's requirements).
 * A magnifier sits inside its left edge, it has the strong border, and the placeholder says what it searches,
 * for example "Search 69 controls by keyword or ID". It is 40px tall (44px on touch) like the other toolbar
 * controls. Put it first in its toolbar, a `flex flex-wrap` row: it takes the full width on phones, and from
 * sm up it starts at 20rem and grows into the row's spare room, up to 32rem. The row wraps as if it were
 * 20rem wide, so it never pushes the other controls onto a new line. On phones the placeholder is 14px, so
 * it fits the field; typed text stays 16px, so phones do not zoom in.
 *
 * With `wide`, as on the search page, it is not a toolbar item: it takes the full width up to 42rem.
 *
 * Accessibility: a native `type="search"` input named by a visually hidden `<label>` (`label`). `hint`
 * becomes a visually hidden description, linked with `aria-describedby`. The icon is decorative.
 * `autoFocus` focuses the field when it mounts; only the search page uses it.
 */
export function SearchBox({
  label,
  value,
  onChange,
  placeholder,
  hint,
  wide = false,
  autoFocus = false,
}: {
  /** The accessible name, for example "Search controls". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** What the search covers and how it matches, read by screen readers after the name. */
  hint?: string;
  wide?: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) input.current?.focus();
    // Only on mount: focusing again later would take focus from the reader.
  }, []);
  return (
    <div className={wide ? "relative w-full max-w-2xl" : "relative w-full sm:w-auto sm:max-w-lg sm:flex-[1_1_20rem]"}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      >
        <circle cx="7" cy="7" r="4.25" />
        <path d="M10.25 10.25L13.5 13.5" />
      </svg>
      <input
        ref={input}
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        aria-describedby={hint ? hintId : undefined}
        className="block min-h-10 w-full rounded-md border border-line-strong bg-page py-1.5 pl-9 pr-3 text-base text-ellipsis text-ink placeholder:text-muted pointer-coarse:min-h-11 max-sm:placeholder:text-sm"
      />
      {hint ? (
        <span id={hintId} className="sr-only">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** One active filter shown as a removable chip. */
export interface FilterChip {
  /** Stable key, for example "stage:deploy". */
  key: string;
  /** The text on the chip, for example "Stage 4: Deployment". */
  label: string;
  /** Clears this one filter (usually a query.set call). */
  onRemove: () => void;
}

/**
 * FilterDrawer: the "Filters" button and panel that hold a tool's secondary filters (spec rule 5).
 * The button reads "Filters" with nothing active and "Filters (n)" with n active filters; each active
 * filter also shows as a chip beside it that removes the filter, so a filter set from the address is
 * visible while the panel is closed. The panel starts closed unless `defaultOpen`.
 *
 * It renders a fragment: the button, the chips, then the panel. Put it inside a `flex flex-wrap` row
 * (your toolbar); the panel takes a full line of its own below the row's other controls.
 *
 * Pass `chips` for every active filter that lives in the panel (not the main filter in the row).
 * `count` defaults to `chips.length`.
 *
 * Accessibility: the button has `aria-expanded` and `aria-controls`; the closed panel is `hidden`, so
 * it leaves the tab order. Each chip is a button named "Remove filter: <label>". Removing a chip moves
 * focus to the Filters button, so focus is never lost.
 */
export function FilterDrawer({
  id = "filters",
  chips,
  count,
  defaultOpen = false,
  children,
}: {
  /** Prefix for the panel id. Change it only if a page has two drawers. */
  id?: string;
  chips: readonly FilterChip[];
  count?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const button = useRef<HTMLButtonElement>(null);
  const n = count ?? chips.length;
  const panelId = `${id}-panel`;
  // Escape closes an open drawer from its button or from inside the panel, and returns focus to the button.
  const closeOnEscape = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Escape" || !open) return;
    e.stopPropagation();
    setOpen(false);
    button.current?.focus();
  };
  return (
    <Fragment>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={closeOnEscape}
        data-testid="filter-drawer-toggle"
        className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium pointer-coarse:min-h-11 ${
          n > 0 ? "border-accent bg-accent-soft text-accent-soft-ink" : "border-line-strong bg-page text-ink hover:bg-raised"
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M2 4h12M4.5 8h7M7 12h2" />
        </svg>
        {n > 0 ? `Filters (${n})` : "Filters"}
      </button>
      {chips.length > 0 ? (
        <ul aria-label="Active filters" className="flex flex-wrap items-center gap-1.5" data-testid="filter-chips">
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                aria-label={`Remove filter: ${chip.label}`}
                data-testid="filter-chip"
                onClick={() => {
                  chip.onRemove();
                  button.current?.focus();
                }}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line-strong bg-page py-0.5 pl-3 pr-2 text-sm hover:bg-raised pointer-coarse:min-h-11"
              >
                {chip.label}
                <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div
        id={panelId}
        hidden={!open}
        onKeyDown={closeOnEscape}
        data-testid="filter-drawer-panel"
        className="w-full basis-full rounded-lg border border-line bg-page p-4"
      >
        <div className="flex flex-col gap-4">{children}</div>
      </div>
    </Fragment>
  );
}
