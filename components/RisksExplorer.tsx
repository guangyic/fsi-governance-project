"use client";

import Link from "next/link";
import { useEffect, useId } from "react";
import { ExceptionBadges, VERIFICATION_TEXT } from "@/components/Badges";
import { ControlChips, MappingDetail, MappingDetailList } from "@/components/MappingDetail";
import { ClampWords } from "@/components/controls/parts";
import { STAGE_PARAM, StageFilter, selectedStages } from "@/components/Filters";
import { withQuery, type QueryState } from "@/components/query";
import {
  CheckToggle,
  Disclosure,
  ExpandAll,
  ExpandableRow,
  ExternalLink,
  FilterDrawer,
  cardClass,
  type FilterChip,
} from "@/components/ui";
import {
  anchorId,
  filterRisks,
  formatDate,
  groupRisksByDimension,
  plural,
  resolveStages,
  toggleStage,
} from "@/lib/crosswalk";
import type { Control, Framework, LifecycleStage, RiskTaxonomy } from "@/lib/types";

export interface RisksProps {
  taxonomies: RiskTaxonomy[];
  stages: LifecycleStage[];
  controls: Pick<Control, "id" | "title">[];
  frameworks: Pick<Framework, "id" | "short_name">[];
}

const ROWS_ID = "risk-rows";

/** On a phone, dimensions start open until they hold at least this many risks; the rest start closed. */
const FIRST_RISKS_OPEN_ON_PHONE = 3;

/** The taxonomy's description, provenance, source discrepancies, and notes: one closed section at the bottom. */
function TaxonomySource({ taxonomy: t, frameworkName }: { taxonomy: RiskTaxonomy; frameworkName: Map<string, string> }) {
  const n = t.discrepancies.length;
  return (
    <Disclosure
      id={anchorId("taxonomy-source", t.id)}
      level={3}
      testId="taxonomy-source"
      title={`About this taxonomy's source${n > 0 ? ` (the sources disagree on ${plural(n, "point")})` : ""}`}
    >
      <div className="max-w-3xl space-y-3 text-sm">
        {t.description ? <p>{t.description}</p> : null}
        <p className="text-muted">
          From{" "}
          {frameworkName.has(t.framework_id) ? (
            <Link href={`/frameworks/${t.framework_id}/`} className="link">
              {frameworkName.get(t.framework_id)}
            </Link>
          ) : (
            t.framework_id
          )}
          , version {t.version}. <ExternalLink href={t.source_url}>Source</ExternalLink>
          {t.source_locator ? ` (${t.source_locator})` : ""}, retrieved{" "}
          <time dateTime={t.retrieved_on}>{formatDate(t.retrieved_on)}</time>. {plural(t.risks.length, "risk")} in{" "}
          {plural(t.dimensions.length, "dimension")}, of which {t.risks.filter((r) => r.abs_top_risk).length} carry the ABS top
          risk tag in this dataset.
        </p>
        {n > 0 ? (
          <div role="note" aria-labelledby={anchorId("discrepancies", t.id)} className="tone-warn rounded-lg p-4" data-testid="discrepancies">
            <h4 id={anchorId("discrepancies", t.id)} className="font-semibold">
              <span aria-hidden="true">⚠ </span>Source discrepancies
            </h4>
            <p className="mt-1">The source documents disagree on the following. The dataset records both readings.</p>
            <ul className="mt-2 space-y-3">
              {t.discrepancies.map((d) => (
                <li key={d.topic}>
                  <p>
                    <strong>{d.topic}.</strong> {d.detail}
                  </p>
                  {d.sources?.length ? (
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {d.sources.map((src) => (
                        <li key={src.title}>
                          {src.url ? (
                            <a href={src.url} rel="noopener noreferrer" className="font-medium underline underline-offset-2">
                              {src.title}
                            </a>
                          ) : (
                            <span className="font-medium">{src.title}</span>
                          )}
                          : {src.statement}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {t.notes.length > 0 ? (
          <div>
            <h4 className="font-semibold">Notes on the source</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
              {t.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Disclosure>
  );
}

function RisksView({ taxonomies, stages, controls, frameworks, query }: RisksProps & { query: QueryState }) {
  const dimensionSelectId = useId();
  const topOnlyId = useId();
  const rawDimension = query.get("dimension");
  const topOnly = query.get("top") === "1";
  const stageIds = selectedStages(query, stages);

  const controlTitle = new Map(controls.map((c) => [c.id, c.title]));
  const frameworkName = new Map(frameworks.map((f) => [f.id, f.short_name]));
  const dimensions = [...new Map(taxonomies.flatMap((t) => t.dimensions).map((d) => [d.id, d])).values()];
  // An unknown id in the URL (for example an old shared link) is ignored, so the select and the list agree.
  const dimension = dimensions.some((d) => d.id === rawDimension) ? rawDimension : "";
  const total = taxonomies.reduce((n, t) => n + t.risks.length, 0);
  const filtered = taxonomies.map((t) => ({
    taxonomy: t,
    risks: filterRisks(t.risks, { dimension, topOnly, stages: stageIds }),
  }));
  const shown = filtered.reduce((n, t) => n + t.risks.length, 0);

  // On a phone, only the first dimensions start open (enough to show the first 3 risks), so the page is a few
  // screens rather than 11. A dimension
  // that holds the address's #risk-* target stays open (HashOpener then opens the row). Choosing any filter
  // opens every dimension that is left, so filtered results are never hidden.
  useEffect(() => {
    if (!window.matchMedia("(max-width: 639px)").matches) return;
    const root = document.getElementById(ROWS_ID);
    if (!root) return;
    let target: HTMLElement | null = null;
    try {
      target = window.location.hash ? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) : null;
    } catch {
      target = null;
    }
    let shown = 0;
    root.querySelectorAll<HTMLDetailsElement>('details[data-testid="risk-dimension"]').forEach((d) => {
      const keep = shown < FIRST_RISKS_OPEN_ON_PHONE || Boolean(target && d.contains(target));
      if (shown < FIRST_RISKS_OPEN_ON_PHONE) shown += d.querySelectorAll('[data-testid="risk"]').length;
      if (!keep) d.open = false;
    });
  }, []);
  const filterKey = `${dimension}|${topOnly}|${stageIds.join(",")}`;
  useEffect(() => {
    if (filterKey === "|false|") return;
    document
      .getElementById(ROWS_ID)
      ?.querySelectorAll<HTMLDetailsElement>('details[data-testid="risk-dimension"]')
      .forEach((d) => (d.open = true));
  }, [filterKey]);

  if (taxonomies.length === 0) {
    return (
      <p className={`${cardClass} bg-surface`} data-testid="no-taxonomies">
        The dataset has no risk taxonomy yet.
      </p>
    );
  }

  const chips: FilterChip[] = stages
    .filter((s) => stageIds.includes(s.id))
    .map((s) => ({
      key: `stage:${s.id}`,
      label: `Stage ${s.number}: ${s.name}`,
      onRemove: () => query.set({ [STAGE_PARAM]: toggleStage(stageIds, s.id, stages) }),
    }));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 max-w-full items-center gap-2">
          <label htmlFor={dimensionSelectId} className="shrink-0 text-sm font-medium">
            Risk dimension
          </label>
          <select
            id={dimensionSelectId}
            value={dimension}
            onChange={(e) => query.set({ dimension: e.target.value || null })}
            className="min-h-10 min-w-0 rounded-md border border-line-strong bg-page px-2.5 py-1.5 text-sm text-ink pointer-coarse:min-h-11"
          >
            <option value="">All dimensions</option>
            {dimensions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <CheckToggle
          checked={topOnly}
          onChange={(on) => query.set({ top: on ? "1" : null })}
          describedBy={`${topOnlyId}-hint`}
          title="Risks that the source tags as top risks of the Association of Banks in Singapore (ABS)."
        >
          ABS top risks only
        </CheckToggle>
        <span id={`${topOnlyId}-hint`} className="sr-only">
          Risks that the source tags as top risks of the Association of Banks in Singapore (ABS).
        </span>
        {stages.length > 0 ? (
          <FilterDrawer chips={chips}>
            <StageFilter query={query} stages={stages} />
          </FilterDrawer>
        ) : null}
        <div className="flex flex-1 basis-full flex-wrap items-center justify-between gap-x-4 gap-y-2 xl:basis-auto">
          <p role="status" aria-live="polite" className="text-sm text-muted xl:ml-auto" data-testid="risk-count">
            Showing {shown} of {plural(total, "risk")}.
          </p>
          <ExpandAll target={ROWS_ID} />
        </div>
      </div>
      <div className="mt-5">
        <div id={ROWS_ID} className="min-w-0 space-y-10">
          {filtered.map(({ taxonomy: t, risks }) => (
            <section key={t.id} aria-labelledby={anchorId("taxonomy", t.id)} data-testid="taxonomy">
              <h2 id={anchorId("taxonomy", t.id)} className="text-sm font-semibold text-muted">
                {t.name}
              </h2>

              {risks.length === 0 ? (
                <p className="mt-4">
                  No risks match these filters. Choose &ldquo;All dimensions&rdquo; or &ldquo;All stages&rdquo;, or clear
                  &ldquo;ABS top risks only&rdquo;.
                </p>
              ) : null}

              <div className="mt-1">
                {groupRisksByDimension(t.dimensions, risks).map(({ dimension: d, risks: list }) => (
                  <Disclosure
                    key={d.id}
                    variant="plain"
                    level={3}
                    headingId={anchorId(`dimension-${t.id}`, d.id)}
                    title={d.name}
                    count={list.length}
                    description={d.summary || undefined}
                    testId="risk-dimension"
                    className="[&>div]:pb-3"
                    data-dimension-id={d.id}
                    defaultOpen
                  >
                    <ul className="divide-y divide-line">
                      {list.map((r) => (
                        <li key={r.id}>
                          <ExpandableRow
                            id={anchorId("risk", r.id)}
                            testId="risk"
                            className="[&>summary]:py-1.5"
                            data-top={r.abs_top_risk ? "true" : "false"}
                            data-dimension={r.dimension}
                            data-stages={r.lifecycle_stages.join(" ")}
                            summary={
                              <span className="flex flex-col gap-1">
                                <span className="block">
                                  <span className="mr-2 font-mono text-sm text-muted">{r.id}</span>
                                  <span className="mr-2 font-semibold">{r.title}</span>
                                  <ExceptionBadges abs_top_risk={r.abs_top_risk} />
                                </span>
                                {r.mitigating_controls.length === 0 ? (
                                  <span className="text-xs text-muted">No control maps to this risk yet.</span>
                                ) : (
                                  <ControlChips
                                    label="Mitigating controls"
                                    items={r.mitigating_controls.map((c) => ({ id: c.control_id, title: controlTitle.get(c.control_id) }))}
                                  />
                                )}
                                <span className="block text-sm text-muted">
                                  <ClampWords text={r.summary} />
                                </span>
                              </span>
                            }
                          >
                            <div className="max-w-3xl space-y-2 text-sm">
                              {r.abs_top_risk_note ? (
                                <p data-testid="top-risk-note">
                                  <span className="font-medium">Note on the top risk tag:</span> {r.abs_top_risk_note}
                                </p>
                              ) : null}
                              {r.notes ? <p className="text-muted">Note: {r.notes}</p> : null}
                              <p className="text-muted">
                                Lifecycle stages:{" "}
                                {r.lifecycle_stages.length === 0
                                  ? "not stage specific"
                                  : resolveStages(r.lifecycle_stages, stages)
                                      .map((s) => `${s.number} ${s.name}`)
                                      .join("; ")}
                                . {VERIFICATION_TEXT[r.verification]}. <ExternalLink href={r.source_url}>Source</ExternalLink>
                              </p>
                            </div>
                            {r.mitigating_controls.length > 0 ? (
                              <>
                                <h4 className="mt-4 text-sm font-semibold">Why these controls</h4>
                                <MappingDetailList className="mt-1.5" label={`Controls that mitigate ${r.id}`}>
                                  {r.mitigating_controls.map((c) => (
                                    <MappingDetail
                                      key={c.control_id}
                                      testId="risk-control"
                                      href={`/controls/${c.control_id}/`}
                                      itemId={c.control_id}
                                      itemTitle={controlTitle.get(c.control_id)}
                                      rationale={c.rationale}
                                      mapping={c}
                                    />
                                  ))}
                                </MappingDetailList>
                              </>
                            ) : null}
                          </ExpandableRow>
                        </li>
                      ))}
                    </ul>
                  </Disclosure>
                ))}
              </div>
              <div className="mt-8">
                <TaxonomySource taxonomy={t} frameworkName={frameworkName} />
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export default withQuery(RisksView);
