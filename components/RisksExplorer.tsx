"use client";

import Link from "next/link";
import { useId } from "react";
import { StageTags, TopRiskBadge, VerificationBadge } from "@/components/Badges";
import { StageFilter, selectedStages } from "@/components/Filters";
import { MappingBadges } from "@/components/MappingMeta";
import { withQuery, type QueryState } from "@/components/query";
import { ExternalLink, JumpNav, cardClass, inputClass, labelClass, toolbarClass } from "@/components/ui";
import { anchorId, filterRisks, formatDate, groupRisksByDimension, plural, resolveStages } from "@/lib/crosswalk";
import type { Control, Framework, LifecycleStage, RiskTaxonomy } from "@/lib/types";

export interface RisksProps {
  taxonomies: RiskTaxonomy[];
  stages: LifecycleStage[];
  controls: Pick<Control, "id" | "title">[];
  frameworks: Pick<Framework, "id" | "short_name">[];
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

  if (taxonomies.length === 0) {
    return (
      <p className={`${cardClass} bg-surface`} data-testid="no-taxonomies">
        This dataset does not include a risk taxonomy yet.
      </p>
    );
  }

  return (
    <div>
      <div className={`${toolbarClass} grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-8`}>
        <div className="space-y-3">
          <div>
            <label htmlFor={dimensionSelectId} className={labelClass}>
              Risk dimension
            </label>
            <select
              id={dimensionSelectId}
              value={dimension}
              onChange={(e) => query.set({ dimension: e.target.value || null })}
              className={inputClass}
            >
              <option value="">All dimensions</option>
              {dimensions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="flex min-h-10 items-center gap-2.5">
              <input
                id={topOnlyId}
                type="checkbox"
                checked={topOnly}
                aria-describedby={`${topOnlyId}-hint`}
                onChange={(e) => query.set({ top: e.target.checked ? "1" : null })}
                className="h-5 w-5 accent-(--accent)"
              />
              <label htmlFor={topOnlyId} className="py-1 text-sm">
                ABS top risks only
              </label>
            </div>
            <p id={`${topOnlyId}-hint`} className="text-sm text-muted">
              Risks the source tags as top risks highlighted by the Association of Banks in Singapore (ABS).
            </p>
          </div>
        </div>
        <StageFilter query={query} stages={stages} />
      </div>
      <p role="status" aria-live="polite" className="mb-6 mt-5 text-sm font-medium" data-testid="risk-count">
        Showing {shown} of {plural(total, "risk")}.
      </p>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <JumpNav
            label="Jump to a dimension"
            heading="Dimensions"
            items={filtered.flatMap(({ taxonomy: t, risks }) =>
              groupRisksByDimension(t.dimensions, risks).map(({ dimension: d, risks: list }) => ({
                key: `${t.id}|${d.id}`,
                href: `#${anchorId(`dimension-${t.id}`, d.id)}`,
                label: d.name,
                count: list.length,
              })),
            )}
          />
        </div>
        <div className="min-w-0 space-y-14">
          {filtered.map(({ taxonomy: t, risks }) => (
            <section key={t.id} aria-labelledby={anchorId("taxonomy", t.id)} data-testid="taxonomy">
              <h2 id={anchorId("taxonomy", t.id)} className="text-2xl font-semibold tracking-tight">
                {t.name}
              </h2>
              {t.description ? <p className="mt-2 max-w-3xl">{t.description}</p> : null}
              <p className="mt-2 text-sm text-muted">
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
                {plural(t.dimensions.length, "dimension")}, of which {t.risks.filter((r) => r.abs_top_risk).length} carry the
                ABS top risk tag in this dataset.
              </p>

              {t.discrepancies.length > 0 ? (
                <div
                  role="note"
                  aria-labelledby={anchorId("discrepancies", t.id)}
                  className="tone-warn mt-4 rounded-lg p-4"
                  data-testid="discrepancies"
                >
                  <h3 id={anchorId("discrepancies", t.id)} className="font-semibold">
                    <span aria-hidden="true">⚠ </span>Source discrepancies
                  </h3>
                  <p className="mt-1 text-sm">The source documents do not agree on the following. Both readings are recorded.</p>
                  <ul className="mt-2 space-y-3 text-sm">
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
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
                  {t.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              ) : null}

              {risks.length === 0 ? (
                <p className="mt-6">
                  No risks in this taxonomy match these filters. Choose all dimensions, all stages, or untick ABS top risks
                  only to see more.
                </p>
              ) : null}

              <div className="mt-6 space-y-8">
                {groupRisksByDimension(t.dimensions, risks).map(({ dimension: d, risks: list }) => (
                  <section key={d.id} aria-labelledby={anchorId(`dimension-${t.id}`, d.id)} data-testid="risk-dimension">
                    <h3 id={anchorId(`dimension-${t.id}`, d.id)} className="scroll-mt-4 border-b border-line pb-2 text-xl font-semibold">
                      {d.name} <span className="text-sm font-normal text-muted">({plural(list.length, "risk")})</span>
                    </h3>
                    {d.summary ? <p className="mt-2 max-w-3xl text-sm text-muted">{d.summary}</p> : null}
                    <ul className="mt-3 space-y-3">
                      {list.map((r) => (
                        <li
                          key={r.id}
                          id={anchorId("risk", r.id)}
                          className={`${cardClass} scroll-mt-4`}
                          data-testid="risk"
                          data-top={r.abs_top_risk ? "true" : "false"}
                          data-dimension={r.dimension}
                          data-stages={r.lifecycle_stages.join(" ")}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                            <h4 className="font-semibold">
                              <span className="mr-2 font-mono text-sm text-muted">{r.id}</span>
                              {r.title}
                            </h4>
                            <span className="flex flex-wrap gap-1.5">
                              {r.abs_top_risk ? <TopRiskBadge /> : null}
                              <VerificationBadge verification={r.verification} />
                            </span>
                          </div>
                          <p className="mt-1.5 max-w-3xl text-sm">{r.summary}</p>
                          {r.abs_top_risk_note ? (
                            <p className="mt-2 border-l-4 border-line-strong pl-3 text-sm" data-testid="top-risk-note">
                              <span className="font-medium">Note on the top risk tag:</span> {r.abs_top_risk_note}
                            </p>
                          ) : null}
                          {r.notes ? <p className="mt-2 text-sm text-muted">Note: {r.notes}</p> : null}
                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                            <StageTags stages={resolveStages(r.lifecycle_stages, stages)} />
                            <ExternalLink href={r.source_url}>Source</ExternalLink>
                          </div>

                          <p className="mt-4 text-sm font-medium">Mitigating controls</p>
                          {r.mitigating_controls.length === 0 ? (
                            <p className="mt-1 text-sm text-muted">No canonical control has been mapped to this risk yet.</p>
                          ) : (
                            <ul className="mt-1.5 space-y-2">
                              {r.mitigating_controls.map((c) => (
                                <li
                                  key={c.control_id}
                                  className="rounded-md border border-line bg-surface p-3 text-sm"
                                  data-testid="risk-control"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                    <Link href={`/controls/${c.control_id}/`} className="link font-medium">
                                      <span className="font-mono text-xs">{c.control_id}</span> {controlTitle.get(c.control_id)}
                                    </Link>
                                    <MappingBadges mapping={c} />
                                  </div>
                                  <p className="mt-2">
                                    <span className="font-medium">Rationale:</span> {c.rationale}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export default withQuery(RisksView);
