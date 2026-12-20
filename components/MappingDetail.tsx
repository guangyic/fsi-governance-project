// The one layout for a mapping shown inside an opened row, on every page that opens rows: framework pages,
// control pages, the gap analysis, and the AI risks page. Also the one look of the control chips that rows
// show at rest. Server-safe: no hooks.
import Link from "next/link";
import type { ReactNode } from "react";
import { CoverageIcon, MappingFacts } from "@/components/Badges";
import { ExternalLink } from "@/components/ui";
import { COVERAGE_LABEL, type CoverageLevel } from "@/lib/crosswalk";
import type { Confidence, MappingOrigin, Relationship, ReviewStatus, Verification } from "@/lib/types";

/** The list that holds MappingDetail items. */
export function MappingDetailList({ label, children, className = "" }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <ul aria-label={label} className={`max-w-4xl space-y-3 ${className}`}>
      {children}
    </ul>
  );
}

/**
 * MappingDetail: one mapping in an opened row, always in this order, with a left rule and no card:
 * 1. the linked item at the other end (a control or a requirement): its ID and title, as a link;
 *    `aside` sits at the end of that line (the gap page shows the baseline's coverage there), and
 *    `summary` (the requirement's summary on a control page) sits under it;
 * 2. "Rationale:" and the rationale;
 * 3. the plain-text facts (MappingFacts: type, confidence, origin, verification, review);
 * 4. "Source", where the mapping has a source of its own to show.
 *
 * `testId` keeps each page's existing test id ("mapping", "risk-control"); every item also carries
 * `data-mapping-detail`, so one selector finds them on all four pages.
 */
export function MappingDetail({
  href,
  itemId,
  itemTitle,
  aside,
  summary,
  rationale,
  mapping,
  verification,
  sourceUrl,
  testId = "mapping",
}: {
  href: string;
  itemId: string;
  itemTitle?: string;
  aside?: ReactNode;
  summary?: ReactNode;
  rationale?: string;
  mapping?: { relationship?: Relationship; confidence?: Confidence; review_status: ReviewStatus; mapping_origin: MappingOrigin };
  verification?: Verification;
  sourceUrl?: string;
  testId?: string;
}) {
  return (
    <li
      className="border-l-2 border-line-strong pl-3 text-sm"
      data-testid={testId}
      data-origin={mapping?.mapping_origin}
      data-mapping-detail=""
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Link href={href} className="link font-medium" data-testid="mapping-item">
          <span className="mr-1.5 font-mono text-xs">{itemId}</span>
          {itemTitle}
        </Link>
        {aside}
      </div>
      {summary ? <p className="mt-0.5 max-w-3xl text-muted">{summary}</p> : null}
      {rationale ? (
        <p className="mt-1 max-w-3xl" data-testid="mapping-rationale">
          <span className="font-medium">Rationale:</span> {rationale}
        </p>
      ) : null}
      {mapping ? (
        <div className="mt-1">
          <MappingFacts mapping={mapping} verification={verification} />
        </div>
      ) : null}
      {sourceUrl ? (
        <p className="mt-1">
          <ExternalLink href={sourceUrl}>Source</ExternalLink>
        </p>
      ) : null}
    </li>
  );
}

/**
 * ControlChips: the controls a row maps to, as plain text in the row's summary line (no links: the whole
 * summary is the toggle, and the same controls are links in the opened row). One look on framework rows
 * and risk rows, always on its own line below the title: each chip shows the control ID, and its title
 * where there is room: from the sm breakpoint up, in rows with at most 3 controls. Otherwise the title is
 * the chip's tooltip. A chip with a `level` shows the coverage symbol and names the level for
 * screen readers.
 */
export function ControlChips({
  label,
  items,
}: {
  label: string;
  items: { id: string; title?: string; level?: CoverageLevel }[];
}) {
  if (items.length === 0) return null;
  const withTitles = items.length <= 3;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={label} data-testid="control-chips">
      {items.map((c) => (
        <li
          key={c.id}
          title={c.level ? `${COVERAGE_LABEL[c.level]}${c.title ? `: ${c.title}` : ""}` : c.title}
          className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded border border-line-strong bg-page px-1.5 text-xs leading-5 text-ink"
        >
          {c.level ? (
            <>
              <CoverageIcon level={c.level} className="h-3 w-3 text-accent" />
              <span className="sr-only">{COVERAGE_LABEL[c.level]}:</span>
            </>
          ) : null}
          <span className="shrink-0 whitespace-nowrap font-mono">{c.id}</span>
          {c.title && withTitles ? <span className="min-w-0 truncate text-muted max-sm:hidden">{c.title}</span> : null}
        </li>
      ))}
    </ul>
  );
}
