import type { ReactNode } from "react";
import Link from "next/link";
import type { SearchMode } from "@/lib/crosswalk";
import { quoteList } from "@/lib/search";
import { COMPARE_TABS, CONTROLS_TABS, type SectionTab } from "@/lib/site";

/** The one content width used by the header, every page, and the footer. */
export const containerClass = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

/** The grid mark used in the header and the footer. */
export function Logo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`${className} shrink-0 text-accent`} fill="currentColor">
      <rect x="2" y="2" width="6" height="6" rx="1" />
      <rect x="9" y="2" width="6" height="6" rx="1" opacity="0.55" />
      <rect x="16" y="2" width="6" height="6" rx="1" />
      <rect x="2" y="9" width="6" height="6" rx="1" opacity="0.55" />
      <rect x="9" y="9" width="6" height="6" rx="1" />
      <rect x="16" y="9" width="6" height="6" rx="1" opacity="0.3" />
      <rect x="2" y="16" width="6" height="6" rx="1" />
      <rect x="9" y="16" width="6" height="6" rx="1" opacity="0.3" />
      <rect x="16" y="16" width="6" height="6" rx="1" opacity="0.55" />
    </svg>
  );
}

/**
 * The masthead of every page: a full-width band with the breadcrumb, an eyebrow, the h1, a short
 * introduction, and optional key facts underneath.
 */
export function PageHeader({
  title,
  intro,
  eyebrow,
  breadcrumb,
  tabs,
  help,
  compact = false,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  eyebrow?: ReactNode;
  breadcrumb?: { href?: string; label: string }[];
  /** A SectionTabs strip, shown above the h1 in place of the breadcrumb. */
  tabs?: ReactNode;
  /**
   * The page's one "How to read this page" panel (PageHelp). Every page that has one shows it in the same
   * place: at the end of the intro line, wrapping under the intro when the intro is long.
   */
  help?: ReactNode;
  /** Tighter spacing and a smaller h1 on phones, for tool pages whose first data item must reach the first screen. */
  compact?: boolean;
  children?: ReactNode;
}) {
  const padding = tabs
    ? "pb-6 pt-3 sm:pb-8 sm:pt-4"
    : compact
      ? "pb-4 pt-4 sm:pb-8 sm:pt-6"
      : "pb-8 pt-6 sm:pb-10 sm:pt-8";
  return (
    <div className="border-b border-line bg-surface">
      <header className={`${containerClass} ${padding}`}>
        {tabs ?? (breadcrumb ? <Breadcrumb items={breadcrumb} className={compact ? "mb-2 sm:mb-4" : "mb-4"} /> : <div className="h-2 sm:h-3" aria-hidden="true" />)}
        {eyebrow ? <p className="mb-2 text-sm font-medium text-muted">{eyebrow}</p> : null}
        <h1 className={`max-w-4xl font-semibold tracking-tight sm:text-4xl ${compact ? "text-2xl" : "text-3xl"}`}>{title}</h1>
        {intro || help ? (
          <div className={`${compact ? "mt-2 sm:mt-3" : "mt-3"} flex flex-wrap items-center gap-x-5 gap-y-2`}>
            {intro ? <div className="max-w-3xl text-base text-muted sm:text-lg">{intro}</div> : null}
            {help ? <div className="text-ink has-open:basis-full">{help}</div> : null}
          </div>
        ) : null}
        {children ? <div className={compact ? "mt-3 sm:mt-5" : "mt-5"}>{children}</div> : null}
      </header>
    </div>
  );
}

/** The body of a page, below the masthead. */
export function PageBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${containerClass} py-8 sm:py-10 ${className}`}>{children}</div>;
}

/** A row of key facts for a masthead: a number or short value, and its label. */
export function FactList({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-3">
      {facts.map((f) => (
        <div key={f.label} className="flex flex-col-reverse">
          <dt className="text-sm text-muted">{f.label}</dt>
          <dd className="text-xl font-semibold tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Breadcrumb({ items, className = "mb-4" }: { items: { href?: string; label: string }[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={`text-sm ${className}`}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden="true">/</span> : null}
            {item.href ? (
              <Link href={item.href} className="link inline-block py-0.5">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * In-page navigation for long pages. Below the lg breakpoint it is a row of chips that scrolls
 * sideways; from lg up it is a vertical list meant for a sticky side rail.
 *
 * It marks no "current section". An earlier version drew a bar on hover that read as a current-section
 * marker and pointed at the wrong section; a wrong highlight is worse than none. Hover underlines the
 * link text instead, and keyboard focus shows the standard focus ring.
 */
export function JumpNav({
  label,
  heading,
  items,
}: {
  label: string;
  heading?: string;
  items: { href: string; label: ReactNode; count?: number; key: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={label}>
      {heading ? (
        <p className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-muted lg:block" aria-hidden="true">
          {heading}
        </p>
      ) : null}
      <ul className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-l lg:border-line lg:px-0 lg:pb-0">
        {items.map((item) => (
          <li key={item.key} className="shrink-0">
            <a
              href={item.href}
              className="flex min-h-9 items-center justify-between gap-3 whitespace-nowrap rounded-md border border-line-strong bg-page px-2.5 py-1 text-sm font-medium hover:bg-surface lg:min-h-0 lg:whitespace-normal lg:rounded-none lg:border-0 lg:bg-transparent lg:py-1.5 lg:pl-3 lg:pr-1 lg:font-normal lg:text-muted lg:hover:bg-transparent lg:hover:text-ink lg:hover:underline lg:underline-offset-[0.18em]"
            >
              <span>{item.label}</span>
              {item.count !== undefined ? <span className="tabular-nums text-muted">{item.count}</span> : null}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A right-pointing arrow for calls to action. Decorative: the link text carries the meaning. */
export function ArrowIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

export function ExternalLink({ href, children, className = "link" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} rel="noopener noreferrer" className={className}>
      {children}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (external site)</span>
    </a>
  );
}

export const inputClass =
  "block w-full rounded-md border border-line-strong bg-page px-3 py-2 text-base text-ink placeholder:text-muted";

export const buttonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-line-strong bg-page px-3.5 py-2 text-sm font-medium text-ink hover:bg-raised";

export const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-base font-semibold text-accent-ink hover:opacity-90";

export const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line-strong bg-page px-4 py-2.5 text-base font-semibold text-ink hover:bg-raised";

export const cardClass = "rounded-lg border border-line bg-page p-4 sm:p-5";

/** Title link of a card whose whole area is clickable: no underline at rest, underlined on hover and focus. */
export const cardTitleLinkClass =
  "text-ink decoration-1 underline-offset-[0.18em] after:absolute after:inset-0 after:content-[''] group-hover:underline group-focus-within:underline";

/** Counts the words of the text inside a React tree. Used to hold PageHelp to its limit. */
export function countWords(node: ReactNode): number {
  if (node === null || node === undefined || typeof node === "boolean") return 0;
  if (typeof node === "string" || typeof node === "number") return String(node).split(/\s+/).filter(Boolean).length;
  if (Array.isArray(node)) return node.reduce<number>((n, child) => n + countWords(child), 0);
  if (typeof node === "object" && "props" in node) {
    return countWords((node as { props: { children?: ReactNode } }).props.children);
  }
  return 0;
}

const warnedHelp = new Set<string>();

/** The most words PageHelp may hold (spec rule 1). */
export const PAGE_HELP_WORD_LIMIT = 60;

/**
 * The "How to read this page" panel: collapsed by default, a few lines of plain-language help, and
 * links to the matching section of the guide and to its glossary.
 *
 * Limits (spec rule 1): at most one per page, at most 60 words, and never a restated glossary
 * definition (link to the glossary instead). Over the limit, the build logs a warning naming the page.
 */
export function PageHelp({
  guideHref,
  guideLabel,
  children,
}: {
  /** The section of /guide/ that explains this page in depth, for example "/guide/#read-matrix". */
  guideHref: string;
  /** The text of that link, for example "Reading the matrix". */
  guideLabel: string;
  children: ReactNode;
}) {
  const words = countWords(children);
  if (words > PAGE_HELP_WORD_LIMIT && !warnedHelp.has(guideHref)) {
    warnedHelp.add(guideHref);
    console.warn(`PageHelp for ${guideHref} has ${words} words; the limit is ${PAGE_HELP_WORD_LIMIT}.`);
  }
  return (
    <details className="group max-w-3xl" data-testid="page-help">
      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-md border border-line-strong bg-page px-3 py-2 text-sm font-medium text-ink hover:bg-raised [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-ink"
        >
          ?
        </span>
        How to read this page
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </summary>
      <div className="mt-2 rounded-lg border border-line bg-page p-4 text-sm leading-relaxed" data-testid="page-help-body">
        <div className="space-y-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">{children}</div>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3">
          <Link href={guideHref} className="link inline-block py-1 font-medium" data-testid="page-help-guide-link">
            Guide: {guideLabel}
          </Link>
          <Link href="/guide/#glossary" className="link inline-block py-1">
            Glossary
          </Link>
        </p>
      </div>
    </details>
  );
}

// ---------------------------------------------------------------- Restructure primitives
// Pages use these shared pieces rather than building parallel versions.
// The client-side ones live in ui-client.tsx and are re-exported here.

export { ExpandAll, FilterDrawer, HashOpener, SearchBox, type FilterChip } from "./ui-client";

/**
 * SearchMatchNote: the extra sentence of a list's count line when SearchBox found nothing exact. In mode "related"
 * it names up to three related terms that matched; in mode "close" it says the list shows close spellings. In
 * any other mode it renders nothing. Put it inside the line's `role="status"` element, after the "Showing n of m"
 * text, and only while the list has at least one row.
 */
export function SearchMatchNote({ query, mode, related = [] }: { query: string; mode: SearchMode; related?: readonly string[] }) {
  if (mode === "close") {
    return (
      <span data-testid="close-match-note">
        {" "}
        No exact match. Showing close matches for &ldquo;{query.trim()}&rdquo;.
      </span>
    );
  }
  if (mode === "related" && related.length > 0) {
    return (
      <span data-testid="related-match-note">
        {" "}
        No exact match. Showing related terms: {quoteList(related.slice(0, MAX_RELATED_TERMS))}.
      </span>
    );
  }
  return null;
}

/** The most related terms SearchMatchNote names. */
const MAX_RELATED_TERMS = 3;

/** A down-pointing chevron for disclosure summaries. Pass a `group-open/<name>:rotate-180` class to turn it. */
export function Chevron({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={`h-4 w-4 shrink-0 text-muted transition-transform ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

const SECTION_TABS: Record<"compare" | "controls", { label: string; tabs: readonly SectionTab[] }> = {
  compare: { label: "Compare", tabs: COMPARE_TABS },
  controls: { label: "Controls", tabs: CONTROLS_TABS },
};

/**
 * SectionTabs: the tab strip that joins the pages of one navigation section (spec section 3).
 * Compare: "All frameworks" (/matrix/) and "One against another" (/gap/). Controls: "By domain"
 * (/controls/) and "By AI risk" (/risks/). Pass it to PageHeader's `tabs` prop so it sits above the h1.
 *
 * Accessibility: a `nav` named "<Section> pages" holding ordinary links; the current page's link has
 * `aria-current="page"` and a 3px bar, so the state shows by shape as well as colour. These are links,
 * not ARIA tabs: each one loads a page. Links are 44px tall for touch.
 */
export function SectionTabs({ section, current }: { section: "compare" | "controls"; current: string }) {
  const { label, tabs } = SECTION_TABS[section];
  return (
    <nav aria-label={`${label} pages`} data-testid="section-tabs" className="-mx-4 mb-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-1 border-b border-line">
        {tabs.map((tab) => {
          const on = tab.href === current;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={`-mb-px inline-flex min-h-11 items-center whitespace-nowrap border-b-[3px] px-3 text-sm ${
                  on
                    ? "border-accent font-semibold text-ink"
                    : "border-transparent font-medium text-muted hover:text-ink hover:underline hover:underline-offset-[0.18em]"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Spread onto a primitive to pass `data-*` attributes through, for example `data-control-id`. */
type DataAttributes = { [key: `data-${string}`]: string | number | boolean | undefined };

/** The shared summary-line behaviour: no marker, pointer, 44px tall on touch, visible focus ring inside the box. */
const summaryBase =
  "flex cursor-pointer list-none items-center gap-3 focus-visible:outline-offset-[-3px] pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden";

/**
 * Disclosure: a collapsible page section built on `<details>` (spec section 3). The summary is one line:
 * the title (as a heading when `level` is set), an optional count, and a chevron.
 *
 * - `id` goes on the `<details>`, so a link to `#id` opens it (HashOpener does this on every page).
 * - `headingId` goes on the heading, for pages whose existing links or tests target the heading.
 * - `level` makes the title an h2, h3, or h4, so the page outline keeps its order; omit it for a
 *   plain title.
 * - `variant="boxed"` (default) draws a bordered card; `variant="plain"` draws only a rule under
 *   the summary, for stacks of sections.
 * - ExpandAll opens and closes it (it carries `data-expandable="section"`).
 *
 * Accessibility: native `<details>`, so the summary is a keyboard-operable button with its
 * expanded state announced. The focus ring shows inside the box; the summary is 44px tall on touch.
 */
export function Disclosure({
  id,
  title,
  count,
  description,
  level,
  headingId,
  defaultOpen = false,
  variant = "boxed",
  className = "",
  testId,
  children,
  ...data
}: {
  id?: string;
  title: ReactNode;
  count?: number;
  /** One line of plain text after the title and count, shown from lg up and cut to the line; not a heading. */
  description?: string;
  level?: 2 | 3 | 4;
  headingId?: string;
  defaultOpen?: boolean;
  variant?: "boxed" | "plain";
  className?: string;
  testId?: string;
  children: ReactNode;
} & DataAttributes) {
  const Heading = level ? (`h${level}` as const) : "span";
  const size = level === 2 ? "text-xl" : level === 3 ? "text-lg" : "text-base";
  const boxed = variant === "boxed";
  return (
    <details
      id={id}
      open={defaultOpen || undefined}
      data-expandable="section"
      data-testid={testId}
      className={`group/disclosure ${boxed ? "rounded-lg border border-line bg-page" : "border-b border-line"} ${className}`}
      {...data}
    >
      <summary
        className={`${summaryBase} min-h-11 ${boxed ? "rounded-lg px-4 py-2.5 hover:bg-surface" : "py-3 hover:text-accent"}`}
      >
        <Heading id={headingId} className={`${size} font-semibold tracking-tight`}>
          {title}
        </Heading>
        {count !== undefined ? (
          <span className="rounded bg-raised px-1.5 text-sm tabular-nums text-muted">{count.toLocaleString("en-GB")}</span>
        ) : null}
        {description ? (
          <span className="hidden min-w-0 truncate text-sm text-muted lg:block" title={description}>
            {description}
          </span>
        ) : null}
        <Chevron className="ml-auto group-open/disclosure:rotate-180" />
      </summary>
      <div className={boxed ? "border-t border-line px-4 py-4" : "pb-5 pt-1"}>{children}</div>
    </details>
  );
}

/**
 * ExpandableRow: one row of a list, built on `<details>` (spec section 3, rule 3). `summary` is the
 * at-rest content, at most 4 things: the id and title as one unit, one strength or status indicator,
 * one chip group or count, and an optional summary of 25 words or fewer. `children` is the detail
 * that opens on click.
 *
 * - `id` lands `#req-*`, `#risk-*`, `#fw-*`, and similar anchors on the row; HashOpener opens it.
 * - Wrap rows in `<ul>`/`<li>` yourself where they form a list.
 * - `data-*` attributes and `testId` pass through to the `<details>`.
 * - ExpandAll opens and closes it (it carries `data-expandable="row"`).
 *
 * Accessibility: native `<details>`; the whole summary line is the toggle. Keep links out of
 * `summary` where you can: a link inside a toggle is hard to use on touch and confusing for screen
 * readers. Put links in the body, or in the row next to the `<details>`. The focus ring shows
 * inside the row; the summary is 44px tall on touch.
 */
export function ExpandableRow({
  id,
  summary,
  defaultOpen = false,
  className = "",
  testId,
  children,
  ...data
}: {
  id?: string;
  summary: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  testId?: string;
  children: ReactNode;
} & DataAttributes) {
  return (
    <details
      id={id}
      open={defaultOpen || undefined}
      data-expandable="row"
      data-testid={testId}
      className={`group/row ${className}`}
      {...data}
    >
      <summary className={`${summaryBase} items-start rounded-md px-3 py-2.5 hover:bg-surface`}>
        <div className="min-w-0 flex-1">{summary}</div>
        <Chevron className="mt-1 group-open/row:rotate-180" />
      </summary>
      <div className="px-3 pb-4 pt-1">{children}</div>
    </details>
  );
}

// ---------------------------------------------------------------- Check box toggles

/**
 * The one look of every on/off toggle in a toolbar ("Singapore core 5", "ABS top risks only", "Show links
 * to other frameworks", "Show all requirements"): a bordered box, 40px tall (44px on touch), holding a
 * square check box and its label. Tinted while on, so the state shows by shape, tick, and colour.
 */
export const toggleBoxClass = (on: boolean) =>
  `inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium pointer-coarse:min-h-11 ${
    on ? "border-accent bg-accent-soft text-accent-soft-ink" : "border-line-strong bg-page text-ink hover:bg-raised"
  }`;

const checkSquare =
  "h-4 w-4 shrink-0 rounded-[3px] border border-line-strong bg-page";

/** The tick inside a checked square. Decorative. */
function Tick({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={`pointer-events-none h-4 w-4 text-accent-ink ${className}`} fill="none" stroke="currentColor" strokeWidth="2.25">
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}

/**
 * The drawn square for a toggle that is a pressed button rather than a check box (the "Singapore core 5"
 * toggle keeps `aria-pressed`). It looks the same as CheckToggle's check box.
 */
export function CheckSquare({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`relative inline-flex ${checkSquare} ${on ? "border-accent bg-accent" : ""}`}>
      {on ? <Tick className="absolute -inset-px" /> : null}
    </span>
  );
}

/**
 * CheckToggle: a real check box with its label, in the shared toggle look (toggleBoxClass). Use it for every
 * on/off filter or display option in a toolbar.
 *
 * Accessibility: a native check box inside its `<label>`, so the whole box is the hit area and the label
 * names the input. `describedBy` points at a hint; `title` shows the hint as a tooltip.
 */
export function CheckToggle({
  checked,
  onChange,
  children,
  id,
  testId,
  describedBy,
  title,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  id?: string;
  testId?: string;
  describedBy?: string;
  title?: string;
  /** Only when the visible label is shortened on small screens: the full label, which contains the visible text. */
  ariaLabel?: string;
}) {
  return (
    <label className={toggleBoxClass(checked)} title={title}>
      <span className="relative inline-flex h-4 w-4 shrink-0">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby={describedBy}
          aria-label={ariaLabel}
          data-testid={testId}
          className={`peer m-0 cursor-pointer appearance-none ${checkSquare} checked:border-accent checked:bg-accent`}
        />
        <Tick className="absolute inset-0 hidden peer-checked:block" />
      </span>
      {children}
    </label>
  );
}
