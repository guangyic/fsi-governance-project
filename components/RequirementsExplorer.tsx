"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CoverageLegend, ExceptionBadges, VERIFICATION_TEXT } from "@/components/Badges";
import { LinkItem, type LinkRow } from "@/components/LinkItem";
import { ControlChips, MappingDetail, MappingDetailList } from "@/components/MappingDetail";
import { CheckToggle, Disclosure, ExpandAll, ExpandableRow, ExternalLink, SearchBox, SearchMatchNote } from "@/components/ui";
import {
  anchorId,
  buildSearchIndex,
  coverageCell,
  groupRequirementsBySection,
  plural,
  type SearchIndex,
} from "@/lib/crosswalk";
import { matchesInMode, searchWithSynonyms } from "@/lib/search";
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

function RowSummary({ r, matchInDetails }: { r: RequirementRow; matchInDetails: boolean }) {
  const lowConfidence = r.mappings.some((m) => m.confidence === "low");
  const disputed = r.mappings.some((m) => m.review_status === "disputed");
  return (
    <div className="flex flex-col gap-1">
      <p className="[&>*]:mr-2">
        <span className="font-mono text-sm text-muted">{r.ref}</span>
        <span className="font-medium">{r.title}</span>
        <ExceptionBadges
          review_status={disputed ? "disputed" : undefined}
          confidence={lowConfidence ? "low" : undefined}
          verification={r.verification}
          unmapped={r.mappings.length === 0}
        />
        {matchInDetails ? (
          <span className="text-xs font-medium text-accent" data-testid="match-hint">
            <span aria-hidden="true">{"\u2193"} </span>Match in details
          </span>
        ) : null}
      </p>
      {/* Plain text at rest: the same controls are links in the row's body (spec section 8). */}
      <ControlChips
        label="Mapped controls"
        items={r.mappings.map((m) => ({ id: m.control_id, title: m.control_title, level: coverageCell([m]).level }))}
      />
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
        <MappingDetailList label={`Controls mapped to ${r.ref}`}>
          {r.mappings.map((m) => (
            <MappingDetail
              key={m.control_id}
              href={`/controls/${m.control_id}/`}
              itemId={m.control_id}
              itemTitle={m.control_title}
              rationale={m.rationale}
              mapping={m}
              sourceUrl={m.source_url !== r.source_url ? m.source_url : undefined}
            />
          ))}
        </MappingDetailList>
      ) : (
        <p className="border-l-2 border-dashed border-line-strong pl-3" data-testid="unmapped">
          <span className="font-medium">Not mapped to a control.</span>{" "}
          {r.unmapped_reason ? `Reason: ${r.unmapped_reason}` : "No control maps to this requirement."}
        </p>
      )}

      {showLinks && r.links.length > 0 ? (
        <div data-testid="cross-references">
          <p className="font-semibold">{plural(r.links.length, "link to another framework", "links to other frameworks")}</p>
          <ul className="mt-1.5 space-y-3">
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
  const linkCount = useMemo(() => requirements.reduce((n, r) => n + r.links.length, 0), [requirements]);
  const searching = text.trim() !== "";

  // Built once per requirement (and, for the full text, per links state), never per keystroke.
  const atRestIndex = useMemo(
    () => new Map<RequirementRow, SearchIndex>(requirements.map((r) => [r, buildSearchIndex(atRestFields(r))])),
    [requirements],
  );
  const allIndex = useMemo(
    () => new Map<RequirementRow, SearchIndex>(requirements.map((r) => [r, buildSearchIndex(allFields(r, showLinks))])),
    [requirements, showLinks],
  );

  const { visible, mode, related } = useMemo(() => {
    const found = searchWithSynonyms(requirements, text, (r) => allIndex.get(r)!);
    return {
      mode: found.mode,
      related: found.related,
      // While searching, a row whose match is only in its closed detail says so; it stays closed until selected.
      visible: found.items.map((r) => ({
        r,
        matchInDetails: found.mode !== "all" && !matchesInMode(found.mode, text, atRestIndex.get(r)!),
      })),
    };
  }, [requirements, text, allIndex, atRestIndex]);
  const sections = groupRequirementsBySection(visible.map((v) => ({ ...v, section: v.r.section })));
  const allOpen = requirements.length <= OPEN_ALL_SECTIONS_UP_TO;

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id={headingId} className="text-xl font-semibold tracking-tight sm:text-2xl">
          Requirements
        </h2>
        <p role="status" aria-live="polite" className="text-sm text-muted" data-testid="requirement-count">
          Showing {visible.length} of {plural(requirements.length, "requirement")}.
          {visible.length > 0 ? <SearchMatchNote query={text} mode={mode} related={related} /> : null}
        </p>
      </div>
      <div className="mb-2 mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 sm:mt-3">
        <SearchBox
          label="Search requirements"
          value={text}
          onChange={setText}
          placeholder={`Search ${plural(requirements.length, "requirement")} by keyword or ID`}
          hint="Searches summaries, notes, and rationales too, and marks the rows that match there. When nothing matches exactly, finds related terms, then close spellings."
        />
        <div className="flex w-full flex-wrap items-center gap-2 sm:contents">
          {linkCount > 0 ? (
            <CheckToggle checked={showLinks} onChange={setShowLinks} testId="links-toggle" ariaLabel="Show links to other frameworks">
              <span className="max-sm:hidden">Show links to other frameworks</span>
              <span className="sm:hidden">Links to other frameworks</span>
            </CheckToggle>
          ) : null}
          <ExpandAll target={LIST_ID} className="sm:ml-auto" />
          {/* On a phone these join the toolbar's flex row, so they share a line with "Expand all" when there is no
              links toggle; from sm up they take a line of their own under the search box. */}
          <div className="contents text-sm sm:flex sm:basis-full sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-1">
            <CoverageLegend />
            <span className="text-muted">Coverage is not compliance.</span>
            <Link href="/guide/#labels" className="link">
              What the labels mean
            </Link>
          </div>
        </div>
      </div>

      {visible.length === 0 ? <p>No requirements match this search. Clear the search box to see them all.</p> : null}

      <div id={LIST_ID} className="space-y-2">
        {sections.map((group, i) => (
          <Disclosure
            key={group.section}
            id={anchorId("section", group.section)}
            title={<span className="text-base leading-snug sm:text-lg">{group.section}</span>}
            count={group.requirements.length}
            level={3}
            defaultOpen={allOpen || i === 0 || searching}
            testId="requirement-section"
          >
            <ul className="-mx-3 -my-2 divide-y divide-line">
              {group.requirements.map(({ r, matchInDetails }) => (
                <li key={r.id}>
                  <ExpandableRow
                    id={anchorId("req", r.id)}
                    testId="requirement"
                    data-requirement-id={r.id}
                    summary={<RowSummary r={r} matchInDetails={matchInDetails} />}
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
