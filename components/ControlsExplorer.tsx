"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { AgreementCount } from "@/components/controls/parts";
import { STAGE_PARAM, StageFilter, selectedStages } from "@/components/Filters";
import { withQuery, type QueryState } from "@/components/query";
import { FilterDrawer, JumpNav, cardTitleLinkClass, inputClass, type FilterChip } from "@/components/ui";
import {
  CONTROL_SORTS,
  SORT_PARAM,
  filterByStages,
  groupControlsByDomain,
  parseControlSort,
  plural,
  searchControls,
  toggleStage,
  type ControlSort,
} from "@/lib/crosswalk";
import type { Control, Domain, LifecycleStage } from "@/lib/types";

export type ControlRow = Pick<Control, "id" | "domain" | "title" | "summary" | "lifecycle_stages"> & {
  /** Frameworks that cover the control at Full or Partial level (controlAgreement). */
  covering: number;
};

const selectClass =
  "min-h-10 rounded-md border border-line-strong bg-page px-2.5 py-1.5 text-sm text-ink pointer-coarse:min-h-11";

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
  const inputId = useId();
  const sortId = useId();
  const sort = parseControlSort(query.get(SORT_PARAM));
  const stageIds = selectedStages(query, stages);
  const visible = filterByStages(searchControls(controls, text), stageIds);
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
        <div className="w-full sm:w-80">
          <label htmlFor={inputId} className="sr-only">
            Search controls
          </label>
          <input
            id={inputId}
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search controls, for example: fairness"
            className={`${inputClass} py-1.5`}
            autoComplete="off"
          />
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={sortId} className="text-sm font-medium">
            Sort
          </label>
          <select
            id={sortId}
            value={sort}
            onChange={(e) => query.set({ [SORT_PARAM]: e.target.value === "library" ? null : e.target.value })}
            className={selectClass}
            data-testid="control-sort"
          >
            {CONTROL_SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        {stages.length > 0 ? (
          <FilterDrawer chips={chips}>
            <StageFilter query={query} stages={stages} />
          </FilterDrawer>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="mt-3 text-sm text-muted" data-testid="control-count">
        Showing {visible.length} of {plural(controls.length, "control")}
        {sort === "library" ? "." : `, ${sort === "most-agreed" ? "most agreed" : "least covered"} first, without domain groups.`}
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
                  <h2 id={`domain-${g.domain.id}`} className="scroll-mt-24 text-lg font-semibold tracking-tight lg:shrink-0">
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
