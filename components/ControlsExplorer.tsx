"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SortControl } from "@/components/SortControl";
import { AgreementCount } from "@/components/controls/parts";
import { STAGE_PARAM, StageFilter, selectedStages } from "@/components/Filters";
import { withQuery, type QueryState } from "@/components/query";
import { FilterDrawer, JumpNav, SearchBox, SearchMatchNote, cardTitleLinkClass, type FilterChip } from "@/components/ui";
import {
  SORT_PARAM,
  buildSearchIndex,
  filterByStages,
  groupControlsByDomain,
  parseControlSort,
  plural,
  toggleStage,
  type ControlSort,
} from "@/lib/crosswalk";
import { preferHyphenatedPhrases, relatedTermsWithSynonyms, searchWithSynonyms } from "@/lib/search";
import type { Control, Domain, LifecycleStage } from "@/lib/types";

export type ControlRow = Pick<Control, "id" | "domain" | "title" | "summary" | "lifecycle_stages"> & {
  /** Frameworks that cover the control at Full or Partial level (controlAgreement). */
  covering: number;
};

/**
 * One compact row: id and title, how many frameworks cover it, and the statement cut to one line.
 * The whole row opens the control page; the title is the link.
 */
function Row({ c, total }: { c: ControlRow; total: number }) {
  return (
    <li
      className="group relative flex items-center gap-x-4 px-2 py-1 hover:bg-surface pointer-coarse:min-h-11 sm:px-3 sm:py-1.5 md:gap-x-8"
      data-testid="control"
      data-stages={(c.lifecycle_stages ?? []).join(" ")}
      data-covering={c.covering}
    >
      <div className="min-w-0 flex-1 lg:flex lg:items-baseline lg:gap-3">
        <Link
          href={`/controls/${c.id}/`}
          className={`${cardTitleLinkClass} text-[15px] font-semibold leading-snug sm:text-base lg:shrink-0`}
          data-control-id={c.id}
        >
          <span className="mr-1.5 font-mono text-sm font-medium text-muted">{c.id}</span>
          {c.title}
        </Link>
        <p className="hidden min-w-0 truncate text-sm text-muted sm:block">{c.summary}</p>
      </div>
      <AgreementCount covering={c.covering} total={total} />
    </li>
  );
}

function ControlsView({
  domains,
  controls,
  stages,
  frameworkCount,
  orders,
  query,
}: {
  domains: Domain[];
  controls: ControlRow[];
  stages: LifecycleStage[];
  frameworkCount: number;
  orders: Record<ControlSort, string[]>;
  query: QueryState;
}) {
  const [text, setText] = useState("");
  const indexes = useMemo(() => new Map(controls.map((c) => [c, buildSearchIndex([c.id, c.title, c.summary])])), [controls]);
  const sort = parseControlSort(query.get(SORT_PARAM));
  const stageIds = selectedStages(query, stages);
  const found = useMemo(() => {
    const indexOf = (c: ControlRow) => indexes.get(c)!;
    const result = searchWithSynonyms(controls, text, indexOf);
    // An id such as CC-GOV-01 finds that one control, not every control that holds "gov" and "01" apart.
    return result.mode === "exact" ? { ...result, items: preferHyphenatedPhrases(result.items, text, indexOf) } : result;
  }, [controls, text, indexes]);
  const visible = filterByStages(found.items, stageIds);
  // The note names only terms that a row still shown holds, not terms that only rows hidden by a stage hold.
  const related = found.mode === "related" ? relatedTermsWithSynonyms(text, visible, (c) => indexes.get(c)!) : undefined;
  const groups = groupControlsByDomain(domains, visible);
  const shown = new Set(visible.map((c) => c.id));
  const byId = new Map(controls.map((c) => [c.id, c]));
  const flat = sort === "library" ? [] : orders[sort].filter((id) => shown.has(id)).map((id) => byId.get(id)!);

  const chips: FilterChip[] = stages
    .filter((s) => stageIds.includes(s.id))
    .map((s) => ({
      key: `stage:${s.id}`,
      label: `Stage ${s.number}: ${s.name}`,
      onRemove: () => query.set({ [STAGE_PARAM]: toggleStage(stageIds, s.id, stages) }),
    }));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          label="Search controls"
          value={text}
          onChange={setText}
          placeholder={`Search ${plural(controls.length, "control")} by keyword or ID`}
          hint="When nothing matches exactly, finds related terms, then close spellings."
        />
        <SortControl value={sort} onChange={(next) => query.set({ [SORT_PARAM]: next === "library" ? null : next })} />
        {stages.length > 0 ? (
          <FilterDrawer chips={chips}>
            <StageFilter query={query} stages={stages} />
          </FilterDrawer>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="mt-3 text-sm text-muted" data-testid="control-count">
        Showing {visible.length} of {plural(controls.length, "control")}
        {sort === "library" ? "." : `, ${sort === "most-agreed" ? "most agreed" : "least covered"} first, without domain groups.`}
        {visible.length > 0 ? <SearchMatchNote query={text} mode={found.mode} related={related} /> : null}
      </p>

      {visible.length === 0 ? (
        <p className="mt-6">No controls match these filters. Clear the search box or choose &ldquo;All stages&rdquo;.</p>
      ) : null}

      {sort === "library" ? (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:mt-6 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-10">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <JumpNav
              label="Domains"
              heading="Domains"
              items={groups.map((g) => ({
                key: g.domain.id,
                href: `#domain-${g.domain.id}`,
                label: g.domain.name,
                count: g.controls.length,
              }))}
            />
          </div>
          <div className="min-w-0 space-y-5">
            {groups.map((g) => (
              <section key={g.domain.id} aria-labelledby={`domain-${g.domain.id}`} data-testid="control-domain">
                <div className="border-b border-line-strong pb-1 sm:px-3 lg:flex lg:items-baseline lg:gap-3">
                  <h2 id={`domain-${g.domain.id}`} className="text-lg font-semibold tracking-tight lg:shrink-0">
                    {g.domain.name}
                  </h2>
                  <p className="text-sm text-muted max-lg:sr-only lg:min-w-0 lg:truncate" title={g.domain.description}>
                    {g.domain.description}
                  </p>
                </div>
                <ul className="divide-y divide-line">
                  {g.controls.map((c) => (
                    <Row key={c.id} c={c} total={frameworkCount} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line lg:mt-6" data-testid="control-flat-list">
          {flat.map((c) => (
            <Row key={c.id} c={c} total={frameworkCount} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default withQuery(ControlsView);
