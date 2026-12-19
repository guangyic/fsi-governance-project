"use client";

import Link from "next/link";
import { useId, useMemo } from "react";
import { CoverageBadge, GapBadge, RelationshipBadge } from "@/components/Badges";
import { LensToggle, lensIsOn, withQuery, type QueryState } from "@/components/query";
import { buttonClass, cardClass, inputClass, labelClass, toolbarClass } from "@/components/ui";
import {
  GAP_STATUS_LABEL,
  anchorId,
  applyLens,
  fsiLensFrameworks,
  gapAnalysis,
  getFramework,
  plural,
  type GapStatus,
} from "@/lib/crosswalk";
import type { Control, Framework, Mapping, Requirement } from "@/lib/types";

export interface GapProps {
  frameworks: Pick<Framework, "id" | "name" | "short_name" | "fsi_lens">[];
  controls: Pick<Control, "id" | "title">[];
  requirements: Pick<Requirement, "id" | "framework_id" | "ref" | "title" | "summary">[];
  mappings: Pick<Mapping, "framework_id" | "requirement_id" | "control_id" | "relationship">[];
}

const ORDER: GapStatus[] = ["gap", "partly-covered", "covered", "not-assessed"];

/** Comparisons offered as one-click starting points while nothing is selected. Pairs not in the dataset are skipped. */
const EXAMPLES: [baseline: string, target: string][] = [
  ["mas-airg", "eu-ai-act"],
  ["nist-ai-rmf", "iso-42001"],
  ["mas-mindforge", "mas-airg"],
];
const EXPLAIN: Record<GapStatus, string> = {
  gap: "The baseline has no coverage of any control this requirement maps to.",
  "partly-covered": "The baseline covers some of the controls, covers them only in part, or the requirement asks for more than the control does.",
  covered: "The baseline fully covers every control this requirement maps to, and the requirement asks for no more than those controls.",
  "not-assessed": "The requirement is unmapped, or has related mappings only.",
};

function GapView({ frameworks, controls, requirements, mappings, query }: GapProps & { query: QueryState }) {
  const baselineSelectId = useId();
  const targetSelectId = useId();
  const showAllId = useId();

  const lensOn = lensIsOn(query);
  const options = applyLens(frameworks, lensOn);
  const baseline = getFramework(options, query.get("baseline"));
  const target = getFramework(options, query.get("target"));
  const showAll = query.get("show") === "all";
  const same = Boolean(baseline && target && baseline.id === target.id);

  const controlTitle = useMemo(() => new Map(controls.map((c) => [c.id, c.title])), [controls]);
  const analysis = useMemo(
    () => (baseline && target && !same ? gapAnalysis({ requirements, mappings }, baseline.id, target.id) : null),
    [baseline, target, same, requirements, mappings],
  );

  const examples = EXAMPLES.flatMap(([b, t]) => {
    const pb = getFramework(options, b);
    const pt = getFramework(options, t);
    return pb && pt ? [{ baseline: pb, target: pt }] : [];
  });

  const visible = analysis
    ? analysis.results
        .filter((r) => showAll || r.status === "gap" || r.status === "partly-covered")
        .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))
    : [];

  return (
    <div>
      <div className={`${toolbarClass} mb-8`}>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
          <div>
            <label htmlFor={baselineSelectId} className={labelClass}>
              Baseline framework <span className="font-normal text-muted">(what you already meet)</span>
            </label>
            <select
              id={baselineSelectId}
              data-testid="baseline-select"
              value={baseline?.id ?? ""}
              onChange={(e) => query.set({ baseline: e.target.value || null })}
              className={inputClass}
            >
              <option value="">Choose a framework</option>
              {options.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.short_name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className={buttonClass}
            disabled={!baseline && !target}
            onClick={() => query.set({ baseline: target?.id ?? null, target: baseline?.id ?? null })}
          >
            <span aria-hidden="true">⇄</span> Swap
          </button>
          <div>
            <label htmlFor={targetSelectId} className={labelClass}>
              Target framework <span className="font-normal text-muted">(what you want to meet)</span>
            </label>
            <select
              id={targetSelectId}
              data-testid="target-select"
              value={target?.id ?? ""}
              onChange={(e) => query.set({ target: e.target.value || null })}
              className={inputClass}
            >
              <option value="">Choose a framework</option>
              {options.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.short_name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <LensToggle query={query} lensNames={fsiLensFrameworks(frameworks).map((f) => f.short_name)} />
        </div>
      </div>

      <div role="status" aria-live="polite" data-testid="gap-status">
        {!baseline || !target ? (
          <p className={`${cardClass} border-dashed`}>Choose a baseline framework and a target framework to see the gap analysis.</p>
        ) : same ? (
          <p className={`${cardClass} border-dashed`}>The baseline and the target are the same framework. Choose two different frameworks.</p>
        ) : analysis ? (
          <p className="text-lg">
            Of the {plural(analysis.summary.total, "requirement")} in <strong>{target.short_name}</strong>,{" "}
            <strong>{analysis.summary.gap}</strong> {analysis.summary.gap === 1 ? "is a gap" : "are gaps"} and{" "}
            <strong>{analysis.summary["partly-covered"]}</strong>{" "}
            {analysis.summary["partly-covered"] === 1 ? "is" : "are"} partly covered when starting from{" "}
            <strong>{baseline.short_name}</strong>.
          </p>
        ) : null}
      </div>

      {!baseline && !target && examples.length > 0 ? (
        <div className="mt-4" data-testid="gap-examples">
          <p className="text-sm font-medium">Or start from an example, baseline first:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {examples.map(({ baseline: b, target: t }) => (
              <li key={`${b.id}|${t.id}`}>
                <Link
                  href={`/gap/?baseline=${b.id}&target=${t.id}${lensOn ? "&lens=fsi" : ""}`}
                  scroll={false}
                  className={buttonClass}
                  data-testid="gap-example"
                >
                  <span>
                    <span className="sr-only">Baseline </span>
                    {b.short_name}
                  </span>
                  <span aria-hidden="true">→</span>
                  <span>
                    <span className="sr-only">, target </span>
                    {t.short_name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {analysis && baseline && target ? (
        <>
          <section aria-labelledby="gap-summary-heading" className="mt-6">
            <h2 id="gap-summary-heading" className="sr-only">
              Summary
            </h2>
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="gap-summary">
              {ORDER.map((status) => (
                <div key={status} className={cardClass} data-status={status}>
                  <dt>
                    <GapBadge status={status} />
                  </dt>
                  <dd className="mt-2">
                    <span className="text-3xl font-semibold tabular-nums" data-testid={`gap-count-${status}`}>
                      {analysis.summary[status]}
                    </span>
                    <span className="mt-1 block text-sm text-muted">{EXPLAIN[status]}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 max-w-3xl text-sm text-muted">
              A result of "covered" means the mapped controls overlap. It does not mean that meeting {baseline.short_name}{" "}
              makes a firm compliant with {target.short_name}.{" "}
              <Link href="/methodology/#gap-analysis" className="link">
                How the gap analysis is computed
              </Link>
            </p>
          </section>

          <section aria-labelledby="gap-results-heading" className="mt-10">
            <h2 id="gap-results-heading" className="text-2xl font-semibold tracking-tight">
              {showAll ? "All target requirements" : "Target requirements not fully covered"}
            </h2>
            <div className="mt-3 flex items-center gap-2.5">
              <input
                id={showAllId}
                type="checkbox"
                checked={showAll}
                onChange={(e) => query.set({ show: e.target.checked ? "all" : null })}
                className="h-5 w-5 accent-(--accent)"
              />
              <label htmlFor={showAllId} className="py-1 text-sm">
                Also show covered and not assessed requirements
              </label>
            </div>
            <p role="status" aria-live="polite" className="mt-2 text-sm text-muted" data-testid="gap-result-count">
              Showing {visible.length} of {plural(analysis.summary.total, "requirement")}.
            </p>

            {visible.length > 0 ? (
              <p className="mt-1 max-w-3xl text-sm text-muted" data-testid="gap-result-legend">
                Under each requirement, the label after {target.short_name} says how the requirement relates to that
                canonical control, and the label after {baseline.short_name} says how strongly {baseline.short_name} covers
                the control.
              </p>
            ) : null}

            {visible.length === 0 ? (
              <p className={`${cardClass} mt-4 bg-surface`}>
                No gaps or partly covered requirements. Tick the box above to see every requirement.
              </p>
            ) : (
              <ul className="mt-4 space-y-3" data-testid="gap-results">
                {visible.map(({ requirement: r, status, controls: involved }) => (
                  <li key={r.id} className={cardClass} data-status={status} data-testid="gap-result">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <h3 className="text-base font-semibold">
                        <Link href={`/frameworks/${target.id}/#${anchorId("req", r.id)}`} className="link">
                          <span className="mr-1.5 font-mono text-sm">{r.ref}</span>
                          {r.title}
                        </Link>
                      </h3>
                      <GapBadge status={status} />
                    </div>
                    <p className="mt-1.5 max-w-3xl text-sm">{r.summary}</p>
                    {involved.length > 0 ? (
                      <>
                        <p className="mt-3 text-sm font-medium">Canonical controls involved</p>
                        <ul className="mt-1.5 space-y-1.5">
                          {involved.map((c) => (
                            <li
                              key={c.control_id}
                              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-md border border-line bg-surface px-3 py-2 text-sm"
                            >
                              <Link href={`/controls/${c.control_id}/`} className="link">
                                <span className="font-mono text-xs">{c.control_id}</span> {controlTitle.get(c.control_id)}
                              </Link>
                              <span className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs text-muted">{target.short_name}:</span>
                                <RelationshipBadge relationship={c.target_relationship} />
                                <span className="text-xs text-muted">{baseline.short_name}:</span>
                                <CoverageBadge level={c.baseline.level} />
                              </span>
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <p className="mt-3 text-sm text-muted">{GAP_STATUS_LABEL[status]}: {EXPLAIN[status]}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

export default withQuery(GapView);
