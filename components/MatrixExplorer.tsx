"use client";

import Link from "next/link";
import { useId, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { CoverageBadge, CoverageIcon, CoverageLegend } from "@/components/Badges";
import { STAGE_PARAM, selectedStages } from "@/components/Filters";
import { LENS_LABEL, LENS_PARAM } from "@/lib/site";
import { LensToggle, lensIsOn, withQuery, type QueryState } from "@/components/query";
import { Disclosure, ExpandAll, ExpandableRow, FilterDrawer, type FilterChip } from "@/components/ui";
import { SortControl, nextSort } from "@/components/compare/SortControl";
import { StageChips } from "@/components/compare/StageChips";
import {
  COVERAGE_LABEL,
  CONTROL_SORTS,
  SORT_PARAM,
  anchorId,
  applyLens,
  buildCoverageIndex,
  controlAgreement,
  coverageFor,
  filterByStages,
  frameworkCoverage,
  fsiLensFrameworks,
  groupControlsByDomain,
  parseControlSort,
  plural,
  sortControlsByAgreement,
  toggleStage,
  type ControlSort,
  type CoverageIndex,
} from "@/lib/crosswalk";
import type { Control, Domain, Framework, LifecycleStage, Mapping } from "@/lib/types";

export interface MatrixProps {
  frameworks: Pick<Framework, "id" | "name" | "short_name" | "fsi_lens">[];
  domains: Domain[];
  controls: Pick<Control, "id" | "domain" | "title" | "lifecycle_stages">[];
  stages: LifecycleStage[];
  mappings: Pick<Mapping, "framework_id" | "control_id" | "relationship">[];
}

type MatrixControl = MatrixProps["controls"][number];
type MatrixFramework = MatrixProps["frameworks"][number];

const NARROW = "(max-width: 639px)";
function subscribeNarrow(callback: () => void) {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

const ALL_RELATED_NOTE = "All mappings are related only, which coverage does not count.";

/** "N of M": the visible frameworks that cover the control at Full or Partial level. */
function Agreement({ index, frameworks, controlId }: { index: CoverageIndex; frameworks: MatrixFramework[]; controlId: string }) {
  const { covering, total } = controlAgreement(index, frameworks, controlId);
  return (
    <span className="whitespace-nowrap tabular-nums" data-testid="agreement" data-covering={covering}>
      {covering} of {total}
      <span className="sr-only"> frameworks</span>
    </span>
  );
}

function MatrixView({ frameworks, domains, controls, stages, mappings, query }: MatrixProps & { query: QueryState }) {
  const domainSelectId = useId();
  const lensOn = lensIsOn(query);
  // An unknown id in the URL (for example an old shared link) is ignored, so the select and the grid agree.
  const rawDomain = query.get("domain");
  const domainFilter = domains.some((d) => d.id === rawDomain) ? rawDomain : "";
  const sort = parseControlSort(query.get(SORT_PARAM));
  const sorted = sort !== "library";
  const isNarrow = useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
  const explicitView = query.get("view");
  const view: "grid" | "list" =
    explicitView === "grid" || explicitView === "list" ? explicitView : isNarrow ? "list" : "grid";

  const index = useMemo(() => buildCoverageIndex(mappings), [mappings]);
  /** Frameworks whose every mapping is "related": coverage shows 0% for them, which needs a word of explanation. */
  const allRelated = useMemo(() => {
    const byFramework = new Map<string, boolean>();
    for (const m of mappings) byFramework.set(m.framework_id, (byFramework.get(m.framework_id) ?? true) && m.relationship === "related");
    return new Set([...byFramework].filter(([, all]) => all).map(([id]) => id));
  }, [mappings]);

  const visibleFrameworks = applyLens(frameworks, lensOn);
  const selected = selectedStages(query, stages);
  const groups = groupControlsByDomain(domains, filterByStages(controls, selected)).filter(
    (g) => !domainFilter || g.domain.id === domainFilter,
  );
  const visibleControls = groups.flatMap((g) => g.controls);
  const flat = sortControlsByAgreement(visibleControls, index, visibleFrameworks, sort);
  const setSort = (next: ControlSort) => query.set({ [SORT_PARAM]: next === "library" ? null : next });

  // On a phone the one-line bar holds the domain and the Filters button; the lens and the sort join the drawer.
  const chips: FilterChip[] = [
    ...stages
      .filter((s) => selected.includes(s.id))
      .map((s) => ({
        key: `stage:${s.id}`,
        label: `Stage ${s.number}: ${s.name}`,
        onRemove: () => query.set({ [STAGE_PARAM]: toggleStage(selected, s.id, stages) }),
      })),
    ...(isNarrow && lensOn ? [{ key: "lens", label: LENS_LABEL, onRemove: () => query.set({ [LENS_PARAM]: null }) }] : []),
    ...(isNarrow && sorted
      ? [{ key: "sort", label: CONTROL_SORTS.find((s) => s.value === sort)!.label, onRemove: () => setSort("library") }]
      : []),
  ];

  const lensToggle = (
    <LensToggle query={query} lensNames={fsiLensFrameworks(frameworks).map((f) => f.short_name)} compact={!isNarrow} />
  );
  const sortControl = <SortControl value={sort} onChange={setSort} />;
  const layoutControl = (
    <div role="group" aria-labelledby="matrix-layout-label">
      <p id="matrix-layout-label" className="mb-1.5 text-sm font-medium">
        Layout
      </p>
      <div className="flex">
        {(["grid", "list"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => query.set({ view: v })}
            className={`min-h-10 border border-line-strong px-3.5 text-sm font-medium first:rounded-l-md last:-ml-px last:rounded-r-md pointer-coarse:min-h-11 ${
              view === v ? "bg-accent text-accent-ink" : "bg-page text-ink hover:bg-raised"
            }`}
          >
            {v === "grid" ? "Grid" : "List"}
          </button>
        ))}
      </div>
    </div>
  );

  const percent = (f: MatrixFramework, list: readonly Pick<Control, "id">[]) => frameworkCoverage(index, f.id, list).percent;

  const listRow = (c: MatrixControl): ReactNode => {
    const cells = visibleFrameworks.map((f) => ({ f, cell: coverageFor(index, f.id, c.id) }));
    const mapped = cells.filter((x) => x.cell.level !== "none");
    const unmapped = cells.filter((x) => x.cell.level === "none");
    return (
      <li key={c.id} data-control-id={c.id}>
        <ExpandableRow
          testId="matrix-row"
          summary={
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0">
                <span className="mr-1.5 font-mono text-xs text-muted">{c.id}</span>
                <span className="font-medium">{c.title}</span>
              </span>
              <span className="shrink-0 text-sm">
                <Agreement index={index} frameworks={visibleFrameworks} controlId={c.id} />
              </span>
            </span>
          }
        >
          {mapped.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Coverage by framework">
              {mapped.map(({ f, cell }) => (
                <li key={f.id}>
                  <CoverageBadge level={cell.level} prefix={`${f.short_name}:`} />
                </li>
              ))}
            </ul>
          ) : null}
          {unmapped.length > 0 ? (
            <p className="mt-1.5 text-sm text-muted">
              {mapped.length === 0
                ? "No framework shown maps to this control."
                : `No mapping from: ${unmapped.map((x) => x.f.short_name).join(", ")}.`}
            </p>
          ) : null}
          <p className="mt-2 text-sm">
            <Link href={`/controls/${c.id}/`} className="link inline-block py-1 font-medium">
              Open {c.id}
            </Link>
          </p>
        </ExpandableRow>
      </li>
    );
  };

  const controlRow = (c: MatrixControl) => (
    <tr key={c.id} data-control-id={c.id}>
      <th scope="row" className="sticky left-0 z-10 border-b border-r border-line bg-page px-2.5 py-0.5 text-left font-normal">
        <Link href={`/controls/${c.id}/`} className="block text-ink decoration-1 underline-offset-[0.18em] hover:underline">
          <span className="block font-mono text-xs leading-4 text-accent">{c.id}</span>
          <span className="line-clamp-2 text-[13px] leading-5 sm:line-clamp-none">{c.title}</span>
        </Link>
      </th>
      <td className="border-b border-r border-line px-2 text-center text-sm">
        <Agreement index={index} frameworks={visibleFrameworks} controlId={c.id} />
      </td>
      {visibleFrameworks.map((f) => {
        const cell = coverageFor(index, f.id, c.id);
        return (
          <td key={f.id} className="border-b border-r border-line p-px text-center" data-level={cell.level}>
            {cell.level === "none" ? (
              <span className="sr-only">No mapping</span>
            ) : (
              <Link
                href={`/controls/${c.id}/#${anchorId("fw", f.id)}`}
                aria-label={`${COVERAGE_LABEL[cell.level]}: ${f.short_name}, ${c.id} ${c.title}, ${plural(cell.mapping_count, "mapping")}`}
                className={`cov-${cell.level} flex min-h-9 items-center justify-center rounded px-px py-0.5 text-center text-[11px] font-medium leading-tight hover:opacity-85`}
              >
                {cell.level === "related" ? (
                  <span>
                    <span className="whitespace-nowrap">
                      <CoverageIcon level="related" className="mr-0.5 inline-block h-3 w-3 align-[-1px]" />
                      Related
                    </span>{" "}
                    only
                  </span>
                ) : (
                  <span>
                    <CoverageIcon level={cell.level} className="mr-0.5 inline-block h-3 w-3 align-[-1px]" />
                    {COVERAGE_LABEL[cell.level]}
                  </span>
                )}
              </Link>
            )}
          </td>
        );
      })}
    </tr>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3" data-testid="matrix-toolbar">
        <div className="flex min-w-0 flex-1 basis-52 items-center gap-2 sm:flex-none sm:basis-auto">
          <label htmlFor={domainSelectId} className="text-sm font-medium">
            Domain
          </label>
          <select
            id={domainSelectId}
            value={domainFilter}
            onChange={(e) => query.set({ domain: e.target.value || null })}
            className="block min-h-10 w-full min-w-0 rounded-md border border-line-strong bg-page px-2.5 py-1.5 text-sm text-ink sm:w-60"
          >
            <option value="">All domains</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        {isNarrow ? null : lensToggle}
        {isNarrow ? null : sortControl}
        <FilterDrawer chips={chips}>
          {isNarrow ? lensToggle : null}
          {isNarrow ? sortControl : null}
          {layoutControl}
          <StageChips query={query} stages={stages} />
        </FilterDrawer>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p role="status" aria-live="polite" className="text-sm" data-testid="matrix-count">
          Showing {plural(visibleControls.length, "control")} against{" "}
          {plural(visibleFrameworks.length, "framework")}
          {sorted ? `, ${CONTROL_SORTS.find((s) => s.value === sort)!.label.toLowerCase()}, without domain groups` : ""}.
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {view === "grid" ? <CoverageLegend /> : null}
          <a href="#summary-heading" className="link inline-block py-1 text-sm">
            Coverage by framework
          </a>
          {view === "list" && !sorted && groups.length > 1 ? (
            <ExpandAll
              target="matrix-list"
              scope="sections"
              openLabel="Expand all domains"
              closeLabel="Collapse all domains"
              testId="matrix-list-toggle-all"
            />
          ) : null}
        </div>
      </div>

      <section aria-labelledby="matrix-heading" className="mt-3">
        <h2 id="matrix-heading" className="sr-only">
          Controls by framework
        </h2>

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
                Coverage of each control (rows{sorted ? "" : ", grouped by domain"}) by each framework (columns), with how
                many frameworks cover it
              </caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 top-0 z-30 w-40 min-w-40 border-b border-r border-line bg-surface px-2.5 py-2 text-left align-bottom font-semibold sm:w-72 sm:min-w-72"
                  >
                    Control
                  </th>
                  <th
                    scope="col"
                    aria-sort={sort === "most-agreed" ? "descending" : sort === "least-covered" ? "ascending" : undefined}
                    className="sticky top-0 z-20 w-[68px] min-w-[68px] border-b border-r border-line bg-surface p-0 align-bottom"
                  >
                    <button
                      type="button"
                      onClick={() => setSort(nextSort(sort))}
                      title="Frameworks shown that cover the control in full or in part. Select to sort."
                      data-testid="agreement-sort"
                      className="flex min-h-11 w-full flex-col items-center justify-end px-1 py-2 text-[11px] leading-tight font-semibold hover:bg-raised"
                    >
                      <span>Frameworks</span>
                      <span className="sr-only">, sort by agreement</span>
                      <span aria-hidden="true" className="font-normal text-muted">
                        {sort === "most-agreed" ? "\u25BC" : sort === "least-covered" ? "\u25B2" : "\u21C5"}
                      </span>
                    </button>
                  </th>
                  {visibleFrameworks.map((f) => (
                    <th
                      key={f.id}
                      scope="col"
                      data-framework-id={f.id}
                      title={allRelated.has(f.id) ? `${f.name}. ${ALL_RELATED_NOTE}` : f.name}
                      className="sticky top-0 z-20 w-[60px] min-w-[60px] border-b border-r border-line bg-surface px-0.5 py-2 text-center align-bottom text-[11px] leading-tight font-semibold"
                    >
                      <span className="block">{f.short_name}</span>
                      <span className="block font-normal tabular-nums text-muted">
                        {percent(f, visibleControls)}%<span className="sr-only"> coverage</span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              {sorted ? (
                <tbody>{flat.map(controlRow)}</tbody>
              ) : (
                groups.map((g) => (
                  <tbody key={g.domain.id}>
                    <tr>
                      <th
                        scope="rowgroup"
                        className="sticky left-0 z-10 border-b border-r border-line bg-raised px-2.5 py-1 text-left font-semibold"
                      >
                        {g.domain.name}
                      </th>
                      <td className="border-b border-r border-line bg-raised" />
                      {visibleFrameworks.map((f) => (
                        <td
                          key={f.id}
                          className="border-b border-r border-line bg-raised px-1 py-1 text-center text-xs font-medium tabular-nums"
                        >
                          {percent(f, g.controls)}%
                          <span className="sr-only">
                            {" "}
                            of {g.domain.name} covered by {f.short_name}
                          </span>
                        </td>
                      ))}
                    </tr>
                    {g.controls.map(controlRow)}
                  </tbody>
                ))
              )}
            </table>
          </div>
        ) : null}

        {view === "list" && visibleFrameworks.length > 0 ? (
          <div data-testid="matrix-list" id="matrix-list">
            {sorted ? (
              <ul className="divide-y divide-line rounded-lg border border-line">{flat.map(listRow)}</ul>
            ) : (
              // On a phone only the first domain starts open, so the list reads as a short index with rows showing.
              groups.map((g, i) => (
                <Disclosure
                  key={g.domain.id}
                  title={g.domain.name}
                  count={g.controls.length}
                  level={3}
                  variant="plain"
                  defaultOpen={!isNarrow || i === 0}
                  data-domain-id={g.domain.id}
                >
                  <ul className="divide-y divide-line rounded-lg border border-line">{g.controls.map(listRow)}</ul>
                </Disclosure>
              ))
            )}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="summary-heading" className="mt-12">
        <h2 id="summary-heading" className="scroll-mt-24 text-2xl font-semibold tracking-tight">
          Coverage by framework
        </h2>
        <p className="mb-3 mt-1 max-w-3xl text-sm text-muted">
          Figures cover the {plural(visibleControls.length, "control")} shown. Coverage is not compliance.{" "}
          <Link href="/methodology/#coverage" className="link">
            How coverage is computed
          </Link>
        </p>
        <div className="relative overflow-x-auto rounded-lg border border-line lg:max-w-4xl" tabIndex={0} role="region" aria-labelledby="summary-heading">
          <table className="w-full text-left text-sm" data-testid="coverage-summary">
            <caption className="sr-only">Coverage of the controls shown, by framework</caption>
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
                const c = frameworkCoverage(index, f.id, visibleControls);
                return (
                  <tr key={f.id} data-framework-id={f.id}>
                    <th scope="row" className="px-3 py-2 font-medium">
                      <Link href={`/frameworks/${f.id}/`} className="link">
                        {f.short_name}
                      </Link>
                      {allRelated.has(f.id) ? (
                        <span className="mt-0.5 block text-xs font-normal text-muted" data-testid="all-related-note">
                          {ALL_RELATED_NOTE}
                        </span>
                      ) : null}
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
