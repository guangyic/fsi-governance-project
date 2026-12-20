"use client";

import type { CSSProperties } from "react";
import type { QueryState } from "@/components/query";
import { parseStages, toggleStage } from "@/lib/crosswalk";
import type { LifecycleStage } from "@/lib/types";

const chip = (on: boolean) =>
  `inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-sm font-medium ${
    on ? "border-accent bg-accent text-accent-ink" : "border-line-strong bg-page text-ink hover:bg-raised"
  }`;

const groupLabel = "mb-1.5 text-sm font-medium";

export const STAGE_PARAM = "stage";

export const selectedStages = (query: QueryState, stages: LifecycleStage[]) => parseStages(query.get(STAGE_PARAM), stages);

/** Multi-select lifecycle stage chips, kept in the `stage` query parameter. Renders nothing when there are no stages. */
export function StageFilter({
  query,
  stages,
  fill = false,
}: {
  query: QueryState;
  stages: LifecycleStage[];
  /** On wide screens, lay the chips out as one row of equal columns instead of letting the row wrap. */
  fill?: boolean;
}) {
  if (stages.length === 0) return null;
  const selected = selectedStages(query, stages);
  return (
    <div role="group" aria-label="Lifecycle stage" data-testid="stage-filter">
      <p className={groupLabel} aria-hidden="true">
        Lifecycle stage
      </p>
      {/* On narrow screens the chips scroll sideways instead of stacking five rows deep. */}
      <div
        className={`-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 ${
          fill ? "xl:grid xl:grid-cols-[auto_repeat(var(--stage-count),minmax(0,1fr))]" : ""
        }`}
        style={fill ? ({ "--stage-count": stages.length } as CSSProperties) : undefined}
      >
        <button
          type="button"
          aria-pressed={selected.length === 0}
          data-stage=""
          onClick={() => query.set({ [STAGE_PARAM]: null })}
          className={chip(selected.length === 0)}
        >
          All stages
        </button>
        {stages.map((s) => {
          const on = selected.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              data-stage={s.id}
              onClick={() => query.set({ [STAGE_PARAM]: toggleStage(selected, s.id, stages) })}
              className={`${chip(on)} ${fill ? "xl:shrink xl:items-start xl:whitespace-normal xl:text-left xl:leading-snug" : ""}`}
            >
              <span className="tabular-nums">{s.number}</span> {s.name}
            </button>
          );
        })}
      </div>
      {selected.length > 0 ? (
        <p className="mt-1.5 text-sm text-muted">
          Showing items tagged with any selected stage. This hides items that are not stage specific.
        </p>
      ) : null}
    </div>
  );
}
