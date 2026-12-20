"use client";

import Link from "next/link";
import { useId, useMemo } from "react";
import { CoverageBadge, CoverageIcon, GapBadge, MappingFacts } from "@/components/Badges";
import { ControlChipList } from "@/components/compare/GapControlSummary";
import { LensToggle, lensIsOn, withQuery, type QueryState } from "@/components/query";
import { ExpandAll, ExpandableRow, buttonClass } from "@/components/ui";
import {
  GAP_STATUS_LABEL,
  anchorId,
  applyLens,
  fsiLensFrameworks,
  gapAnalysis,
  gapControlSummary,
  getFramework,
  plural,
  type GapControl,
  type GapStatus,
} from "@/lib/crosswalk";
import type { Control, Framework, Mapping, Requirement } from "@/lib/types";

export interface GapProps {
  frameworks: Pick<Framework, "id" | "name" | "short_name" | "fsi_lens">[];
  controls: Pick<Control, "id" | "title">[];
  requirements: Pick<Requirement, "id" | "framework_id" | "ref" | "title" | "summary">[];
  /** Rationale is passed only where the gap rule can use the mapping (relationship other than "related"). */
  mappings: (Pick<Mapping, "framework_id" | "requirement_id" | "control_id" | "relationship" | "confidence" | "review_status" | "mapping_origin"> &
    Partial<Pick<Mapping, "rationale">>)[];
}

const ORDER: GapStatus[] = ["gap", "partly-covered", "covered", "not-assessed"];

/** Comparisons offered as one-click starting points while nothing is selected. Pairs not in the dataset are skipped. */
const EXAMPLES: [baseline: string, target: string][] = [
  ["mas-airg", "eu-ai-act"],
  ["nist-ai-rmf", "iso-42001"],
  ["mas-mindforge", "mas-airg"],
];

/** The one-line meaning of each count, naming the framework you already follow. */
function explain(status: GapStatus, baseline: string): string {
  switch (status) {
    case "gap":
      return `${baseline} covers none of the controls the requirement calls for.`;
    case "partly-covered":
      return `${baseline} covers some of the controls, or covers them only in part, or the requirement asks for more.`;
    case "covered":
      return `${baseline} fully covers every control the requirement calls for, and the requirement asks for no more.`;
    case "not-assessed":
      return "The requirement has no mapping, or only related mappings.";
  }
}

/** The gap rule's own test for a control that counts towards "covered". */
const fullyCovered = (c: GapControl) =>
  c.baseline.strength === 1 && (c.target_relationship === "equivalent" || c.target_relationship === "narrower");

const pickerLabel = "mb-1 block text-sm font-medium";
const pickerSelect = "block min-h-10 w-full rounded-md border border-line-strong bg-page px-2.5 py-1.5 text-base text-ink sm:text-sm";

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
  const data = useMemo(() => ({ requirements, mappings }), [requirements, mappings]);
  const ready = Boolean(baseline && target && !same);
  const analysis = useMemo(
    () => (ready && baseline && target ? gapAnalysis(data, baseline.id, target.id) : null),
    [ready, baseline, target, data],
  );
  const controlSummary = useMemo(
    () => (ready && baseline && target ? gapControlSummary(data, baseline.id, target.id, controls) : null),
    [ready, baseline, target, data, controls],
  );
  /** The first counted mapping of each target requirement to each control: the one gapAnalysis records. */
  const targetMapping = useMemo(() => {
    const byKey = new Map<string, GapProps["mappings"][number]>();
    if (!target) return byKey;
    for (const m of mappings) {
      if (m.framework_id !== target.id || m.relationship === "related") continue;
      const key = `${m.requirement_id}|${m.control_id}`;
      if (!byKey.has(key)) byKey.set(key, m);
    }
    return byKey;
  }, [mappings, target]);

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
      <div className="rounded-lg border border-line bg-surface p-3 sm:p-4">
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr] lg:grid-cols-[1fr_auto_1fr_auto]">
          <div>
            <label htmlFor={baselineSelectId} className={pickerLabel}>
              You already follow
            </label>
            <select
              id={baselineSelectId}
              data-testid="baseline-select"
              value={baseline?.id ?? ""}
              onChange={(e) => query.set({ baseline: e.target.value || null })}
              className={pickerSelect}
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
            <label htmlFor={targetSelectId} className={pickerLabel}>
              You want to check
            </label>
            <select
              id={targetSelectId}
              data-testid="target-select"
              value={target?.id ?? ""}
              onChange={(e) => query.set({ target: e.target.value || null })}
              className={pickerSelect}
            >
              <option value="">Choose a framework</option>
              {options.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.short_name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3 lg:col-span-1">
            <LensToggle query={query} lensNames={fsiLensFrameworks(frameworks).map((f) => f.short_name)} compact />
          </div>
        </div>
      </div>

      <div role="status" aria-live="polite" data-testid="gap-status" className="mt-5">
        {!baseline || !target ? (
          <p className="rounded-lg border border-dashed border-line p-4">
            Choose a framework you already follow and one you want to check.
          </p>
        ) : same ? (
          <p className="rounded-lg border border-dashed border-line p-4">
            Both choices are the same framework. Choose two different frameworks.
          </p>
        ) : analysis ? (
          <p className="text-lg">
            Of the {plural(analysis.summary.total, `${target.short_name} requirement`)},{" "}
            <strong>{analysis.summary.gap}</strong> {analysis.summary.gap === 1 ? "is a gap" : "are gaps"} and{" "}
            <strong>{analysis.summary["partly-covered"]}</strong>{" "}
            {analysis.summary["partly-covered"] === 1 ? "is" : "are"} partly covered by <strong>{baseline.short_name}</strong>.
          </p>
        ) : null}
      </div>

      {!baseline && !target && examples.length > 0 ? (
        <div className="mt-4" data-testid="gap-examples">
          <p className="text-sm font-medium">Or start from an example. The framework you already follow comes first:</p>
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
                    <span className="sr-only">You follow </span>
                    {b.short_name}
                  </span>
                  <span aria-hidden="true">→</span>
                  <span>
                    <span className="sr-only">, you want to check </span>
                    {t.short_name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {analysis && controlSummary && baseline && target ? (
        <>
          <section aria-labelledby="gap-summary-heading" className="mt-3">
            <h2 id="gap-summary-heading" className="sr-only">
              Requirement counts
            </h2>
            <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4" data-testid="gap-summary">
              {ORDER.map((status) => (
                <div
                  key={status}
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-line bg-page px-3 py-2.5"
                  data-status={status}
                >
                  <dt>
                    <GapBadge status={status} />
                  </dt>
                  <dd className="order-first text-2xl font-semibold leading-none tabular-nums" data-testid={`gap-count-${status}`}>
                    {analysis.summary[status]}
                  </dd>
                  <dd className="basis-full text-sm text-muted">{explain(status, baseline.short_name)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-sm text-muted">
              Covered means the controls overlap, not that you comply.{" "}
              <Link href="/methodology/#gap-analysis" className="link">
                How the gap analysis is computed
              </Link>
            </p>
          </section>

          <section aria-labelledby="gap-controls-heading" className="mt-6" data-testid="gap-control-summary">
            <h2 id="gap-controls-heading" className="text-xl font-semibold tracking-tight">
              Controls {target.short_name} calls for
            </h2>
            <p className="mt-1 max-w-4xl text-sm text-muted" data-testid="gap-control-summary-note">
              {target.short_name} calls for{" "}
              {plural(
                controlSummary.not_covered.length + controlSummary.covered_in_part.length + controlSummary.covered.length,
                "control",
              )}
              , and {baseline.short_name} fully covers {controlSummary.covered.length}.
              {controlSummary.not_covered.length > 0
                ? ` A requirement is a gap only when ${baseline.short_name} covers none of its controls, so uncovered controls can sit inside partly covered requirements.`
                : ""}
            </p>
            <div className="mt-3 space-y-4">
              <ControlChipList
                kind="not-covered"
                heading={`Controls ${target.short_name} calls for that ${baseline.short_name} does not cover`}
                items={controlSummary.not_covered}
                titles={controlTitle}
              />
              <ControlChipList
                kind="covered-in-part"
                heading={`Controls ${target.short_name} calls for that ${baseline.short_name} covers only in part`}
                items={controlSummary.covered_in_part}
                titles={controlTitle}
              />
            </div>
          </section>

          <section aria-labelledby="gap-results-heading" className="mt-8">
            <h2 id="gap-results-heading" className="text-xl font-semibold tracking-tight">
              {showAll ? `All ${target.short_name} requirements` : `${target.short_name} requirements not fully covered`}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
              <div className="flex items-center gap-2.5">
                <input
                  id={showAllId}
                  type="checkbox"
                  checked={showAll}
                  onChange={(e) => query.set({ show: e.target.checked ? "all" : null })}
                  className="h-5 w-5 accent-(--accent)"
                />
                <label htmlFor={showAllId} className="py-1 text-sm">
                  Show all requirements
                </label>
              </div>
              <p role="status" aria-live="polite" className="text-sm text-muted" data-testid="gap-result-count">
                Showing {visible.length} of {plural(analysis.summary.total, "requirement")}.
              </p>
              <ExpandAll target="gap-results" scope="rows" testId="gap-expand-all" className="ml-auto" />
            </div>

            {visible.length > 0 ? (
              <p className="mt-1 text-sm text-muted" data-testid="gap-result-legend">
                Chips name the controls {baseline.short_name} does not fully cover. Select a requirement to see each control
                and its rationale.
              </p>
            ) : null}

            {visible.length === 0 ? (
              <p className="mt-3 rounded-lg border border-line bg-surface p-4">
                No gaps or partly covered requirements. Tick “Show all requirements” to see the rest.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-lg border border-line" data-testid="gap-results" id="gap-results">
                {visible.map(({ requirement: r, status, controls: involved }) => {
                  const short = involved.filter((c) => !fullyCovered(c));
                  return (
                    <li key={r.id} data-status={status} data-testid="gap-result">
                      <ExpandableRow
                        id={anchorId("req", r.id)}
                        testId="gap-result-row"
                        className="[&>summary]:py-1.5"
                        summary={
                          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                            <span className="min-w-0 flex-1 basis-72">
                              <span className="mr-1.5 font-mono text-xs text-muted">{r.ref}</span>
                              <span className="font-medium">{r.title}</span>
                            </span>
                            {short.length > 0 ? (
                              <span className="flex flex-wrap gap-1" data-testid="gap-result-chips">
                                {short.map((c) => (
                                  <span
                                    key={c.control_id}
                                    className={`inline-flex items-center gap-1 rounded px-1.5 font-mono text-xs leading-5 ${
                                      c.baseline.strength === 0 ? "tone-bad" : "tone-warn"
                                    }`}
                                  >
                                    {c.baseline.strength === 0 ? (
                                      <span aria-hidden="true">{"\u2715"}</span>
                                    ) : (
                                      <CoverageIcon level="partial" />
                                    )}
                                    <span className="sr-only">{c.baseline.strength === 0 ? "Not covered: " : "Covered in part: "}</span>
                                    {c.control_id}
                                  </span>
                                ))}
                              </span>
                            ) : null}
                            <GapBadge status={status} />
                          </span>
                        }
                      >
                        <p className="max-w-3xl text-sm">{r.summary}</p>
                        {involved.length > 0 ? (
                          <ul className="mt-3 space-y-3">
                            {involved.map((c) => {
                              const m = targetMapping.get(`${r.id}|${c.control_id}`);
                              return (
                                <li key={c.control_id} className="rounded-md border border-line bg-surface px-3 py-2 text-sm">
                                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                                    <Link href={`/controls/${c.control_id}/`} className="link font-medium">
                                      <span className="font-mono text-xs">{c.control_id}</span> {controlTitle.get(c.control_id)}
                                    </Link>
                                    <span className="flex items-center gap-1.5">
                                      <span className="text-xs text-muted">{baseline.short_name}:</span>
                                      <CoverageBadge level={c.baseline.level} />
                                    </span>
                                  </div>
                                  {m ? (
                                    <div className="mt-1.5">
                                      <MappingFacts mapping={m} />
                                      {m.rationale ? <p className="mt-1 max-w-3xl">{m.rationale}</p> : null}
                                    </div>
                                  ) : null}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-muted">
                            {GAP_STATUS_LABEL[status]}: {explain(status, baseline.short_name)}
                          </p>
                        )}
                        <p className="mt-2 text-sm">
                          <Link href={`/frameworks/${target.id}/#${anchorId("req", r.id)}`} className="link inline-block py-1">
                            Open {r.ref} in {target.short_name}
                          </Link>
                        </p>
                      </ExpandableRow>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

export default withQuery(GapView);
