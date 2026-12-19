"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { RiskTiers, StageTags } from "@/components/Badges";
import { StageFilter, selectedStages } from "@/components/Filters";
import { withQuery, type QueryState } from "@/components/query";
import { JumpNav, inputClass, labelClass, toolbarClass } from "@/components/ui";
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
      <div className={`${toolbarClass} grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-8`}>
        <div>
          <label htmlFor={inputId} className={labelClass}>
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
      </div>
      <p role="status" aria-live="polite" className="mt-5 text-sm font-medium" data-testid="control-count">
        Showing {visible.length} of {plural(controls.length, "control")}.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <JumpNav
            label="Domains"
            heading="Domains"
            items={groups.map((g) => ({
              key: g.domain.id,
              href: `#domain-${g.domain.id}`,
              label: g.domain.name,
              count: g.controls.length,
            }))}
          />
        </div>

        <div className="min-w-0">
          {visible.length === 0 ? (
            <p>No controls match these filters. Clear the search box or choose All stages to see more.</p>
          ) : null}

          <div className="space-y-12">
            {groups.map((g) => (
              <section key={g.domain.id} aria-labelledby={`domain-${g.domain.id}`}>
                <h2 id={`domain-${g.domain.id}`} className="scroll-mt-4 text-2xl font-semibold tracking-tight">
                  {g.domain.name}
                </h2>
                <p className="mt-1 max-w-3xl text-muted">{g.domain.description}</p>
                <ul className="mt-4 divide-y divide-line border-y border-line">
                  {g.controls.map((c) => (
                    <li
                      key={c.id}
                      className="grid grid-cols-1 gap-x-8 gap-y-3 py-4 md:grid-cols-[minmax(0,1fr)_13rem]"
                      data-testid="control"
                      data-stages={(c.lifecycle_stages ?? []).join(" ")}
                    >
                      <div>
                        <h3 className="font-semibold">
                          <Link href={`/controls/${c.id}/`} className="link" data-control-id={c.id}>
                            <span className="mr-1.5 font-mono text-sm">{c.id}</span>
                            {c.title}
                          </Link>
                        </h3>
                        <p className="mt-1 max-w-3xl text-sm">{c.summary}</p>
                        {stages.length > 0 ? (
                          <div className="mt-2" data-testid="control-stage-tags">
                            <StageTags stages={resolveStages(c.lifecycle_stages, stages)} />
                          </div>
                        ) : null}
                      </div>
                      <div className="space-y-1.5 text-sm">
                        <p className="text-muted">Applies at risk tiers</p>
                        <RiskTiers tiers={c.risk_tier_applicability} />
                        <p className="pt-1 text-muted">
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
      </div>
    </div>
  );
}

export default withQuery(ControlsView);
