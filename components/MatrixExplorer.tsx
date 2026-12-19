"use client";

import Link from "next/link";
import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { CoverageBadge, CoverageIcon } from "@/components/Badges";
import { StageFilter, selectedStages } from "@/components/Filters";
import { LensToggle, lensIsOn, withQuery, type QueryState } from "@/components/query";
import { buttonClass, disclosureClass, inputClass, labelClass, toolbarClass } from "@/components/ui";
import {
  COVERAGE_LABEL,
  anchorId,
  applyLens,
  buildCoverageIndex,
  coverageFor,
  filterByStages,
  frameworkCoverage,
  fsiLensFrameworks,
  groupControlsByDomain,
  plural,
  type CoverageLevel,
} from "@/lib/crosswalk";
import type { Control, Domain, Framework, LifecycleStage, Mapping } from "@/lib/types";

export interface MatrixProps {
  frameworks: Pick<Framework, "id" | "name" | "short_name" | "fsi_lens">[];
  domains: Domain[];
  controls: Pick<Control, "id" | "domain" | "title" | "lifecycle_stages">[];
  stages: LifecycleStage[];
  mappings: Pick<Mapping, "framework_id" | "control_id" | "relationship">[];
}

const NARROW = "(max-width: 639px)";
function subscribeNarrow(callback: () => void) {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

const LEVELS: CoverageLevel[] = ["full", "partial", "related", "none"];
const LEGEND: Record<CoverageLevel, string> = {
  full: "At least one requirement is equivalent to, or broader than, the control.",
  partial: "The strongest mapping is partial or narrower.",
  related: "Related requirements only. Does not count as coverage.",
  none: "No requirement maps to the control.",
};

function MatrixView({ frameworks, domains, controls, stages, mappings, query }: MatrixProps & { query: QueryState }) {
  const domainSelectId = useId();
  const lensOn = lensIsOn(query);
  // An unknown id in the URL (for example an old shared link) is ignored, so the select and the grid agree.
  const rawDomain = query.get("domain");
  const domainFilter = domains.some((d) => d.id === rawDomain) ? rawDomain : "";
  const isNarrow = useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
  const explicitView = query.get("view");
  const view: "grid" | "list" =
    explicitView === "grid" || explicitView === "list" ? explicitView : isNarrow ? "list" : "grid";

  const index = useMemo(() => buildCoverageIndex(mappings), [mappings]);
  const visibleFrameworks = applyLens(frameworks, lensOn);
  const groups = groupControlsByDomain(domains, filterByStages(controls, selectedStages(query, stages))).filter(
    (g) => !domainFilter || g.domain.id === domainFilter,
  );
  const visibleControlCount = groups.reduce((n, g) => n + g.controls.length, 0);

  // In the list, a narrow screen starts with the domains closed so the page is a short index, not one long scroll.
  // A reader's own choice for a domain wins over that default.
  const [domainOpen, setDomainOpen] = useState<Record<string, boolean>>({});
  const openByDefault = !isNarrow || groups.length === 1;
  const isOpen = (id: string) => domainOpen[id] ?? openByDefault;
  const allOpen = groups.every((g) => isOpen(g.domain.id));
  const setAllOpen = (open: boolean) => setDomainOpen(Object.fromEntries(domains.map((d) => [d.id, open])));

  return (
    <div>
      <div className={toolbarClass}>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="w-full sm:w-72">
            <label htmlFor={domainSelectId} className={labelClass}>
              Domain
            </label>
            <select
              id={domainSelectId}
              value={domainFilter}
              onChange={(e) => query.set({ domain: e.target.value || null })}
              className={inputClass}
            >
              <option value="">All domains</option>
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div role="group" aria-label="Layout">
            <p className={labelClass} aria-hidden="true">
              Layout
            </p>
            <div className="flex">
              {(["grid", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => query.set({ view: v })}
                  className={`min-h-10 border border-line-strong px-3.5 text-sm font-medium first:rounded-l-md last:-ml-px last:rounded-r-md ${
                    view === v ? "bg-accent text-accent-ink" : "bg-page text-ink hover:bg-raised"
                  }`}
                >
                  {v === "grid" ? "Grid" : "List"}
                </button>
              ))}
            </div>
          </div>
          <div className="min-w-0 flex-1 basis-80">
            <LensToggle query={query} lensNames={fsiLensFrameworks(frameworks).map((f) => f.short_name)} />
          </div>
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <StageFilter query={query} stages={stages} fill />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p role="status" aria-live="polite" className="text-sm font-medium" data-testid="matrix-count">
            Showing {plural(visibleControlCount, "control")} against {plural(visibleFrameworks.length, "framework")}.
          </p>
          <a href="#summary-heading" className="link inline-block py-1 text-sm">
            Coverage by framework
          </a>
        </div>
        <section aria-labelledby="legend-heading" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 id="legend-heading" className="text-sm font-semibold">
            Legend
          </h2>
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {LEVELS.map((level) => (
              <li key={level} className="flex items-center" title={LEGEND[level]}>
                <CoverageBadge level={level} />
              </li>
            ))}
          </ul>
          <details className="w-full text-sm sm:w-auto">
            <summary className={disclosureClass}>What the levels mean</summary>
            <ul className="mt-2 space-y-1.5 rounded-md border border-line bg-page p-3 sm:max-w-xl">
              {LEVELS.map((level) => (
                <li key={level} className="flex items-start gap-2">
                  <span className="w-28 shrink-0">
                    <CoverageBadge level={level} />
                  </span>
                  <span className="text-muted">{LEGEND[level]}</span>
                </li>
              ))}
            </ul>
          </details>
        </section>
      </div>

      <section aria-labelledby="matrix-heading" className="mt-8">
        <h2 id="matrix-heading" className="text-2xl font-semibold tracking-tight">
          Controls by framework
        </h2>
        <p className="mb-3 mt-1 max-w-3xl text-sm text-muted">
          {view === "grid"
            ? "Select a cell to open the control at that framework's mappings. Domain rows show each framework's coverage of the domain. The table scrolls in both directions."
            : "Each control lists the frameworks that map to it. Select a control to see the mappings."}
        </p>

        {visibleFrameworks.length === 0 ? <p>No frameworks to show.</p> : null}

        {view === "grid" && visibleFrameworks.length > 0 ? (
          <div
            className="relative max-h-[80vh] w-fit max-w-[min(100%,calc(100vw-2rem))] overflow-auto rounded-lg border border-line"
            tabIndex={0}
            role="region"
            aria-labelledby="matrix-heading"
            data-testid="matrix-scroll"
          >
            <table className="border-separate border-spacing-0 text-sm" data-testid="matrix-table">
              <caption className="sr-only">
                Coverage of each canonical control (rows, grouped by domain) by each framework (columns)
              </caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 top-0 z-30 w-36 min-w-36 border-b border-r border-line bg-surface px-3 py-2 text-left align-bottom font-semibold sm:w-64 sm:min-w-64"
                  >
                    Canonical control
                  </th>
                  {visibleFrameworks.map((f) => (
                    <th
                      key={f.id}
                      scope="col"
                      data-framework-id={f.id}
                      className="sticky top-0 z-20 w-16 min-w-16 border-b border-r border-line bg-surface px-1 py-2 text-center align-bottom text-[11px] leading-tight font-semibold"
                    >
                      <Link href={`/frameworks/${f.id}/`} className="link inline-block py-1" title={f.name}>
                        {f.short_name}
                      </Link>
                      <span className="block font-normal tabular-nums text-muted">
                        {frameworkCoverage(index, f.id, groups.flatMap((g) => g.controls)).percent}%
                        <span className="sr-only"> coverage</span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              {groups.map((g) => (
                <tbody key={g.domain.id}>
                  <tr>
                    <th
                      scope="rowgroup"
                      className="sticky left-0 z-10 border-b border-r border-line bg-raised px-3 py-2 text-left font-semibold"
                    >
                      {g.domain.name}
                    </th>
                    {visibleFrameworks.map((f) => (
                      <td
                        key={f.id}
                        className="border-b border-r border-line bg-raised px-1.5 py-2 text-center text-xs font-medium tabular-nums"
                      >
                        {frameworkCoverage(index, f.id, g.controls).percent}%
                        <span className="sr-only">
                          {" "}
                          of {g.domain.name} covered by {f.short_name}
                        </span>
                      </td>
                    ))}
                  </tr>
                  {g.controls.map((c) => (
                    <tr key={c.id} data-control-id={c.id}>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-b border-r border-line bg-page px-3 py-1.5 text-left font-normal"
                      >
                        <Link
                          href={`/controls/${c.id}/`}
                          className="block py-0.5 text-ink decoration-1 underline-offset-[0.18em] hover:underline"
                        >
                          <span className="block font-mono text-xs text-accent">{c.id}</span>
                          <span className="line-clamp-2 text-[13px] leading-snug sm:line-clamp-none sm:text-sm">{c.title}</span>
                        </Link>
                      </th>
                      {visibleFrameworks.map((f) => {
                        const cell = coverageFor(index, f.id, c.id);
                        return (
                          <td key={f.id} className="border-b border-r border-line p-1 text-center" data-level={cell.level}>
                            {cell.level === "none" ? (
                              <span className="sr-only">No mapping</span>
                            ) : (
                              <Link
                                href={`/controls/${c.id}/#${anchorId("fw", f.id)}`}
                                aria-label={`${COVERAGE_LABEL[cell.level]}: ${f.short_name}, ${c.id} ${c.title}, ${plural(cell.mapping_count, "mapping")}`}
                                className={`cov-${cell.level} flex min-h-10 flex-col items-center justify-center rounded px-1 text-xs font-medium leading-tight hover:opacity-85`}
                              >
                                <CoverageIcon level={cell.level} className="mb-0.5 h-3.5 w-3.5" />
                                <span>{cell.level === "related" ? "Related" : COVERAGE_LABEL[cell.level]}</span>
                              </Link>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        ) : null}

        {view === "list" && visibleFrameworks.length > 0 ? (
          <div data-testid="matrix-list">
            {groups.length > 1 ? (
              <div className="mb-3 flex justify-end">
                <button
                  type="button"
                  className={buttonClass}
                  aria-expanded={allOpen}
                  data-testid="matrix-list-toggle-all"
                  onClick={() => setAllOpen(!allOpen)}
                >
                  {allOpen ? "Collapse all domains" : "Expand all domains"}
                </button>
              </div>
            ) : null}
            <div className="divide-y divide-line rounded-lg border border-line">
            {groups.map((g) => (
              <details
                key={g.domain.id}
                open={isOpen(g.domain.id)}
                onToggle={(e) => {
                  const open = e.currentTarget.open;
                  if (open !== isOpen(g.domain.id)) setDomainOpen((s) => ({ ...s, [g.domain.id]: open }));
                }}
                data-domain-id={g.domain.id}
              >
                <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-surface">
                  <h3 id={`list-${g.domain.id}`} className="text-lg font-semibold">
                    {g.domain.name}
                  </h3>
                  <span className="shrink-0 text-sm tabular-nums text-muted">{plural(g.controls.length, "control")}</span>
                </summary>
                <ul className="divide-y divide-line border-t border-line px-4" aria-labelledby={`list-${g.domain.id}`}>
                  {g.controls.map((c) => {
                    const cells = visibleFrameworks.map((f) => ({ f, cell: coverageFor(index, f.id, c.id) }));
                    const mapped = cells.filter((x) => x.cell.level !== "none");
                    const unmappedCount = cells.length - mapped.length;
                    return (
                      <li key={c.id} className="py-3" data-control-id={c.id}>
                        <Link href={`/controls/${c.id}/`} className="link inline-block py-0.5 font-medium">
                          <span className="font-mono text-sm">{c.id}</span> {c.title}
                        </Link>
                        {mapped.length > 0 ? (
                          <ul className="mt-2 flex flex-wrap gap-1.5">
                            {mapped.map(({ f, cell }) => (
                              <li key={f.id}>
                                <CoverageBadge level={cell.level} prefix={`${f.short_name}:`} />
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {unmappedCount > 0 ? (
                          <p className="mt-1.5 text-sm text-muted">
                            {mapped.length === 0 ? "No mapping from any framework shown." : `No mapping from ${plural(unmappedCount, "other framework")}.`}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </details>
            ))}
            </div>
          </div>
        ) : null}
      </section>

      <section aria-labelledby="summary-heading" className="mt-12">
        <h2 id="summary-heading" className="scroll-mt-4 text-2xl font-semibold tracking-tight">
          Coverage by framework
        </h2>
        <p className="mb-3 mt-1 max-w-3xl text-sm text-muted">
          Coverage is the share of the {plural(visibleControlCount, "control")} shown that the framework maps to in full
          or in part. The weighted figure counts a partial mapping as half.{" "}
          <Link href="/methodology/#coverage" className="link">
            How coverage is computed
          </Link>
        </p>
        <div className="relative overflow-x-auto rounded-lg border border-line lg:max-w-4xl" tabIndex={0} role="region" aria-labelledby="summary-heading">
          <table className="w-full text-left text-sm" data-testid="coverage-summary">
            <caption className="sr-only">Coverage of the canonical controls shown, by framework</caption>
            <thead className="bg-surface">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Framework
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Controls covered
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Coverage
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Weighted
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visibleFrameworks.map((f) => {
                const c = frameworkCoverage(
                  index,
                  f.id,
                  groups.flatMap((g) => g.controls),
                );
                return (
                  <tr key={f.id} data-framework-id={f.id}>
                    <th scope="row" className="px-3 py-2 font-medium">
                      <Link href={`/frameworks/${f.id}/`} className="link">
                        {f.short_name}
                      </Link>
                    </th>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {c.covered} of {c.total}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      <span className="inline-flex items-center justify-end gap-2">
                        <span
                          aria-hidden="true"
                          className="hidden h-2 w-20 overflow-hidden rounded-full border border-line-strong sm:block"
                        >
                          <span className="block h-full bg-accent" style={{ width: `${c.percent}%` }} />
                        </span>
                        {c.percent}%
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.weighted_percent}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default withQuery(MatrixView);
