"use client";

import Link from "next/link";
import { NatureBadge, StatusBadge } from "@/components/Badges";
import { LensToggle, lensIsOn, withQuery, type QueryState } from "@/components/query";
import { cardTitleLinkClass, toolbarClass } from "@/components/ui";
import { applyLens, formatDate, fsiLensFrameworks, plural } from "@/lib/crosswalk";
import type { Framework } from "@/lib/types";

function FrameworksListView({ frameworks, query }: { frameworks: Framework[]; query: QueryState }) {
  const lensOn = lensIsOn(query);
  const visible = applyLens(frameworks, lensOn);
  return (
    <div>
      <div className={`${toolbarClass} flex flex-wrap items-center justify-between gap-x-6 gap-y-3`}>
        <LensToggle query={query} lensNames={fsiLensFrameworks(frameworks).map((f) => f.short_name)} />
      </div>
      <p role="status" aria-live="polite" className="mt-5 text-sm font-medium" data-testid="framework-count">
        Showing {visible.length} of {plural(frameworks.length, "framework")}.
      </p>
      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-lg border border-line" data-testid="framework-list">
        {visible.map((f) => (
          <li
            key={f.id}
            data-framework-id={f.id}
            className="group relative grid grid-cols-1 gap-x-8 gap-y-3 bg-page p-4 hover:bg-surface focus-within:bg-surface sm:p-5 md:grid-cols-[minmax(0,1fr)_17rem]"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-accent">{f.short_name}</p>
              <h2 className="mt-0.5 text-lg font-semibold leading-snug">
                <Link href={`/frameworks/${f.id}/`} className={cardTitleLinkClass}>
                  {f.name}
                </Link>
              </h2>
              <p className="mt-1 text-sm text-muted">
                {f.publisher} · {f.jurisdiction} · Version {f.version}
              </p>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex flex-wrap gap-1.5">
                <StatusBadge status={f.status} />
                <NatureBadge nature={f.nature} />
                {f.fsi_lens ? (
                  <span className="inline-flex items-center rounded border border-line-strong px-2 py-0.5 text-xs font-medium leading-5">
                    Singapore core 5
                  </span>
                ) : null}
              </div>
              <p className="text-muted">
                {plural(f.requirement_count, "requirement")}, {plural(f.mapping_count, "mapping")}. Source retrieved{" "}
                {formatDate(f.retrieved_on)}.
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default withQuery(FrameworksListView);
