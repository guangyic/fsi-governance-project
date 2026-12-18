"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { RiskTiers, StageTags } from "@/components/Badges";
import { StageFilter, selectedStages } from "@/components/Filters";
import { withQuery, type QueryState } from "@/components/query";
import { inputClass } from "@/components/ui";
import { filterByStages, groupControlsByDomain, plural, resolveStages, searchControls } from "@/lib/crosswalk";
import type { Control, Domain, LifecycleStage } from "@/lib/types";

export type ControlRow = Pick<Control, "id" | "domain" | "title" | "summary" | "risk_tier_applicability" | "lifecycle_stages"> & {
  mapping_count: number;
  framework_count: number;
};

function ControlsView({
  domains,
  controls,
  stages,
  query,
}: {
  domains: Domain[];
  controls: ControlRow[];
  stages: LifecycleStage[];
  query: QueryState;
}) {
  const [text, setText] = useState("");
  const inputId = useId();
  const visible = filterByStages(searchControls(controls, text), selectedStages(query, stages));
  const groups = groupControlsByDomain(domains, visible);

  return (
    <div>
      <div className="mb-6 max-w-3xl space-y-4">
        <div className="max-w-xl">
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium">
          Search controls
        </label>
        <input
          id={inputId}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="For example: inventory, fairness, CC-AGT"
          className={inputClass}
          autoComplete="off"
        />
        </div>
        <StageFilter query={query} stages={stages} />
        <p role="status" aria-live="polite" className="text-sm text-muted" data-testid="control-count">
          Showing {visible.length} of {plural(controls.length, "control")}.
        </p>
      </div>

      <nav aria-label="Domains" className="mb-8">
        <ul className="flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <li key={g.domain.id}>
              <a
                href={`#domain-${g.domain.id}`}
                className="inline-flex min-h-8 items-center rounded-md border border-line-strong px-2.5 py-1 text-sm font-medium hover:bg-surface"
              >
                {g.domain.name} <span className="ml-1.5 text-muted">{g.controls.length}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {visible.length === 0 ? <p>No controls match these filters.</p> : null}

      <div className="space-y-10">
        {groups.map((g) => (
          <section key={g.domain.id} aria-labelledby={`domain-${g.domain.id}`}>
            <h2 id={`domain-${g.domain.id}`} className="scroll-mt-4 text-2xl font-semibold tracking-tight">
              {g.domain.name}
            </h2>
            <p className="mt-1 max-w-3xl text-muted">{g.domain.description}</p>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {g.controls.map((c) => (
                <li key={c.id} className="grid gap-x-6 gap-y-2 py-4 md:grid-cols-[1fr_15rem]" data-testid="control" data-stages={(c.lifecycle_stages ?? []).join(" ")}>
                  <div>
                    <h3 className="font-semibold">
                      <Link href={`/controls/${c.id}/`} className="link" data-control-id={c.id}>
                        <span className="mr-1.5 font-mono text-sm">{c.id}</span>
                        {c.title}
                      </Link>
                    </h3>
                    <p className="mt-1 text-sm">{c.summary}</p>
                    {stages.length > 0 ? (
                      <div className="mt-2" data-testid="control-stage-tags">
                        <StageTags stages={resolveStages(c.lifecycle_stages, stages)} />
                      </div>
                    ) : null}
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-muted">Risk tiers:</span>
                      <RiskTiers tiers={c.risk_tier_applicability} />
                    </div>
                    <p className="text-muted">
                      {c.mapping_count === 0
                        ? "No mappings yet."
                        : `${plural(c.mapping_count, "mapping")} from ${plural(c.framework_count, "framework")}.`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export default withQuery(ControlsView);
