"use client";

import { STAGE_PARAM, selectedStages } from "@/components/Filters";
import type { QueryState } from "@/components/query";
import { toggleStage } from "@/lib/crosswalk";
import type { LifecycleStage } from "@/lib/types";

/** Short chip labels for the five lifecycle stages (spec: "1 Design" and so on). Unknown stages keep their full name. */
const SHORT_NAME: Record<string, string> = {
  "context-design": "Design",
  data: "Data",
  "build-review": "Build",
  deployment: "Deploy",
  "monitoring-change": "Monitor",
};

export const stageShortName = (s: Pick<LifecycleStage, "id" | "name">) => SHORT_NAME[s.id] ?? s.name;

const chip = (on: boolean) =>
  `inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-sm font-medium pointer-coarse:min-h-11 ${
    on ? "border-accent bg-accent text-accent-ink" : "border-line-strong bg-page text-ink hover:bg-raised"
  }`;

/**
 * Lifecycle stage chips with short labels, for the matrix's Filters drawer. Same query parameter
 * (`stage`), test id (`stage-filter`), and `data-stage` attributes as the shared StageFilter; each
 * button's accessible name starts with its visible text and adds the stage's full name.
 */
export function StageChips({ query, stages }: { query: QueryState; stages: LifecycleStage[] }) {
  if (stages.length === 0) return null;
  const selected = selectedStages(query, stages);
  return (
    <div role="group" aria-labelledby="matrix-stage-label" data-testid="stage-filter">
      <p id="matrix-stage-label" className="mb-1.5 text-sm font-medium">
        Lifecycle stage
      </p>
      <div className="flex flex-wrap gap-1.5">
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
              title={s.name}
              onClick={() => query.set({ [STAGE_PARAM]: toggleStage(selected, s.id, stages) })}
              className={chip(on)}
            >
              <span className="tabular-nums">{s.number}</span> {stageShortName(s)}
              <span className="sr-only">: {s.name}</span>
            </button>
          );
        })}
      </div>
      {selected.length > 0 ? (
        <p className="mt-1.5 text-sm text-muted">
          Showing controls tagged with any selected stage. This hides controls that are not stage specific.
        </p>
      ) : null}
    </div>
  );
}
