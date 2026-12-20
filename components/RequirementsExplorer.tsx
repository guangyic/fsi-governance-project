"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { CoverageIcon, CoverageLegend, ExceptionBadges, MappingFacts, VERIFICATION_TEXT } from "@/components/Badges";
import { LinkItem, type LinkRow } from "@/components/LinkItem";
import { Disclosure, ExpandAll, ExpandableRow, ExternalLink, inputClass } from "@/components/ui";
import {
  COVERAGE_LABEL,
  anchorId,
  coverageCell,
  groupRequirementsBySection,
  matchesQuery,
  plural,
} from "@/lib/crosswalk";
import type { Mapping, Requirement } from "@/lib/types";

export interface RequirementRow extends Requirement {
  mappings: (Mapping & { control_title: string })[];
  /** Links from this requirement to other frameworks. */
  links: LinkRow[];
  /** Set when the requirement is listed under `unmapped`. */
  unmapped_reason?: string;
}

/** With more requirements than this, only the first section starts open (spec section 4). */
const OPEN_ALL_SECTIONS_UP_TO = 25;

const LIST_ID = "requirements-list";

/**
 * Hyphens count as spaces, so "third-party" finds "Third Party" and the reverse. Control ids such as
 * CC-GOV-01 still match, because both sides are treated the same way.
 */
const loosen = (s: string | undefined) => s?.replace(/[-\u2010-\u2013]/g, " ");
const matches = (query: string, fields: (string | undefined)[]) => matchesQuery(loosen(query) ?? "", fields.map(loosen));

/** The text a row shows while it is closed: what the reader can already see without opening it. */
function atRestFields(r: RequirementRow): (string | undefined)[] {
  return [r.ref, r.title, r.section, ...r.mappings.flatMap((m) => [m.control_id, m.control_title])];
}

/** Everything a row holds, closed or open. Links count only while they are shown. */
function allFields(r: RequirementRow, withLinks: boolean): (string | undefined)[] {
  return [
    ...atRestFields(r),
    r.summary,
    r.notes,
    r.unmapped_reason,
    ...r.mappings.map((m) => m.rationale),
    ...(withLinks ? r.links.flatMap((l) => [l.target_framework_name, l.target_ref, l.rationale, l.note]) : []),
  ];
}

function RowSummary({ r }: { r: RequirementRow }) {
  const lowConfidence = r.mappings.some((m) => m.confidence === "low");
  const disputed = r.mappings.some((m) => m.review_status === "disputed");
  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-mono text-sm text-muted">{r.ref}</span>
        <span className="font-medium">{r.title}</span>
        <ExceptionBadges
          review_status={disputed ? "disputed" : undefined}
          confidence={lowConfidence ? "low" : undefined}
          verification={r.verification}
          unmapped={r.mappings.length === 0}
        />
      </p>
      {r.mappings.length > 0 ? (
        // Plain text at rest: the same controls are links in the row's body (spec section 8).
        <ul className="flex flex-wrap gap-1.5" aria-label="Mapped controls" data-testid="control-chips">
          {r.mappings.map((m) => {
            const level = coverageCell([m]).level;
            return (
              <li
                key={m.control_id}
                title={COVERAGE_LABEL[level]}
                className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded border border-line bg-page px-1.5 py-0.5 text-xs leading-5 text-ink"
              >
                <CoverageIcon level={level} className="h-3 w-3 text-accent" />
                <span className="sr-only">{COVERAGE_LABEL[level]}:</span>
                <span className="shrink-0 whitespace-nowrap font-mono">{m.control_id}</span>
                <span className="min-w-0 truncate text-muted">{m.control_title}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function RowDetail({ r, frameworkSourceUrl, showLinks }: { r: RequirementRow; frameworkSourceUrl: string; showLinks: boolean }) {
  return (
    <div className="max-w-4xl space-y-3 text-sm">
      <p className="text-base">{r.summary}</p>
      {r.notes ? <p className="text-muted">Note: {r.notes}</p> : null}
      <p className="text-muted">
        {r.source_url !== frameworkSourceUrl ? (
          <>
            <ExternalLink href={r.source_url}>Source for {r.ref}</ExternalLink>
            {" · "}
          </>
        ) : null}
        {VERIFICATION_TEXT[r.verification]}
      </p>

      {r.mappings.length > 0 ? (
        <ul className="space-y-2" aria-label={`Controls mapped to ${r.ref}`}>
          {r.mappings.map((m) => (
            <li
              key={m.control_id}
              className="rounded-md border border-line bg-surface p-3"
              data-testid="mapping"
              data-origin={m.mapping_origin}
            >
              <Link href={`/controls/${m.control_id}/`} className="link font-medium">
                <span className="font-mono text-sm">{m.control_id}</span> {m.control_title}
              </Link>
              <div className="mt-1">
                <MappingFacts mapping={m} />
              </div>
              <p className="mt-1.5">
                <span className="font-medium">Rationale:</span> {m.rationale}
              </p>
              {m.source_url !== r.source_url ? (
                <p className="mt-1">
                  <ExternalLink href={m.source_url}>Source</ExternalLink>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-md border border-dashed border-line-strong p-3" data-testid="unmapped">
          <span className="font-medium">Not mapped to a control.</span>{" "}
          {r.unmapped_reason ? `Reason: ${r.unmapped_reason}` : "No control maps to this requirement."}
        </p>
      )}

      {showLinks && r.links.length > 0 ? (
        <div data-testid="cross-references">
          <p className="font-semibold">{plural(r.links.length, "link to another framework", "links to other frameworks")}</p>
          <ul className="mt-1.5 space-y-2">
            {r.links.map((l) => (
              <LinkItem key={`${l.target_framework_id}|${l.target_ref}`} link={l} direction="out" />
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export default function RequirementsExplorer({
  requirements,
  frameworkSourceUrl,
  headingId,
}: {
  requirements: RequirementRow[];
  /** Id of the list's h2, which the page's section is labelled by. */
  headingId: string;
  /** The framework's official source. A requirement's own source shows only when it differs. */
  frameworkSourceUrl: string;
}) {
  const [text, setText] = useState("");
  const [showLinks, setShowLinks] = useState(false);
  const inputId = useId();
  const linksId = useId();
  const linkCount = useMemo(() => requirements.reduce((n, r) => n + r.links.length, 0), [requirements]);
  const searching = text.trim() !== "";

  const visible = useMemo(
    () =>
      requirements
        .filter((r) => matches(text, allFields(r, showLinks)))
        // While searching, a row opens when the match is in text that is hidden while it is closed.
        .map((r) => ({ r, reveal: searching && !matches(text, atRestFields(r)) })),
    [requirements, text, showLinks, searching],
  );
  const sections = groupRequirementsBySection(visible.map((v) => ({ ...v, section: v.r.section })));
  const allOpen = requirements.length <= OPEN_ALL_SECTIONS_UP_TO;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h2 id={headingId} className="mr-2 w-full scroll-mt-24 text-2xl font-semibold tracking-tight sm:w-auto">
          Requirements
        </h2>
        <div className="w-full sm:flex sm:w-auto sm:items-center sm:gap-3">
          <label htmlFor={inputId} className="mb-1 block shrink-0 text-sm font-medium sm:mb-0">
            Search requirements
          </label>
          <input
            id={inputId}
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="For example: third-party, CC-GOV"
            className={`${inputClass} sm:w-80`}
            autoComplete="off"
            aria-describedby={`${inputId}-hint`}
          />
          <span id={`${inputId}-hint`} className="sr-only">
            Searches summaries, notes, and rationales too, and opens the rows that match there.
          </span>
        </div>
        {linkCount > 0 ? (
          <label
            htmlFor={linksId}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium pointer-coarse:min-h-11"
          >
            <input
              id={linksId}
              type="checkbox"
              checked={showLinks}
              onChange={(e) => setShowLinks(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
              data-testid="links-toggle"
            />
            Show links to other frameworks
          </label>
        ) : null}
        <ExpandAll target={LIST_ID} openLabel="Show all rationales" closeLabel="Hide all rationales" className="sm:ml-auto" />
      </div>

      <div className="mb-3 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <p role="status" aria-live="polite" className="font-medium" data-testid="requirement-count">
          Showing {visible.length} of {plural(requirements.length, "requirement")}.
        </p>
        <CoverageLegend />
        <span className="text-muted">Coverage is not compliance.</span>
        <Link href="/guide/#labels" className="link">
          What the labels mean
        </Link>
      </div>

      {visible.length === 0 ? <p>No requirements match this search. Clear the search box to see them all.</p> : null}

      <div id={LIST_ID} className="space-y-2">
        {sections.map((group, i) => (
          <Disclosure
            key={group.section}
            id={anchorId("section", group.section)}
            title={<span className="text-base sm:text-lg">{group.section}</span>}
            count={group.requirements.length}
            level={3}
            defaultOpen={allOpen || i === 0 || searching}
            testId="requirement-section"
          >
            <ul className="-mx-3 -my-2 divide-y divide-line">
              {group.requirements.map(({ r, reveal }) => (
                <li key={r.id}>
                  <ExpandableRow
                    id={anchorId("req", r.id)}
                    testId="requirement"
                    data-requirement-id={r.id}
                    defaultOpen={reveal}
                    summary={<RowSummary r={r} />}
                  >
                    <RowDetail r={r} frameworkSourceUrl={frameworkSourceUrl} showLinks={showLinks} />
                  </ExpandableRow>
                </li>
              ))}
            </ul>
          </Disclosure>
        ))}
      </div>
    </div>
  );
}
