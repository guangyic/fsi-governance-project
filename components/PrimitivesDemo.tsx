"use client";

// The FilterDrawer and ExpandAll exercised on real data, for /dev/primitives/ and its end-to-end tests.
import { StageFilter, STAGE_PARAM, selectedStages } from "@/components/Filters";
import { withQuery, type QueryState } from "@/components/query";
import { ExpandAll, ExpandableRow, FilterDrawer, type FilterChip } from "@/components/ui";
import { filterByStages, toggleStage } from "@/lib/crosswalk";
import type { LifecycleStage } from "@/lib/types";

interface DemoControl {
  id: string;
  title: string;
  summary: string;
  lifecycle_stages?: string[];
}

function Demo({ query, controls, stages }: { query: QueryState; controls: DemoControl[]; stages: LifecycleStage[] }) {
  const selected = selectedStages(query, stages);
  const shown = filterByStages(controls, selected);
  const chips: FilterChip[] = stages
    .filter((s) => selected.includes(s.id))
    .map((s) => ({
      key: `stage:${s.id}`,
      label: `Stage ${s.number}: ${s.name}`,
      onRemove: () => query.set({ [STAGE_PARAM]: toggleStage(selected, s.id, stages) }),
    }));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <FilterDrawer chips={chips}>
          <StageFilter query={query} stages={stages} />
        </FilterDrawer>
        <ExpandAll target="demo-rows" />
      </div>
      <p role="status" className="mt-3 text-sm" data-testid="demo-count">
        Showing {shown.length} of {controls.length} controls
      </p>
      <ul id="demo-rows" className="mt-3 divide-y divide-line rounded-lg border border-line">
        {shown.map((c) => (
          <li key={c.id}>
            <ExpandableRow
              id={`demo-${c.id}`}
              testId="demo-row"
              data-control-id={c.id}
              summary={
                <span>
                  <span className="font-mono text-sm text-muted">{c.id}</span> <span className="font-medium">{c.title}</span>
                </span>
              }
            >
              <p className="text-sm">{c.summary}</p>
            </ExpandableRow>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default withQuery(Demo);
