"use client";

import Link from "next/link";
import { NATURE_LABEL, StatusBadge } from "@/components/Badges";
import { LensToggle, lensIsOn, withQuery, type QueryState } from "@/components/query";
import { cardTitleLinkClass } from "@/components/ui";
import { applyLens, fsiLensFrameworks, plural } from "@/lib/crosswalk";
import { LENS_LABEL } from "@/lib/site";
import type { Framework } from "@/lib/types";

function FrameworksListView({
  frameworks,
  coverage,
  query,
}: {
  frameworks: Framework[];
  /** Framework id -> share of canonical controls covered in full or in part, in percent. */
  coverage: Record<string, number>;
  query: QueryState;
}) {
  const lensOn = lensIsOn(query);
  const visible = applyLens(frameworks, lensOn);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <LensToggle query={query} lensNames={fsiLensFrameworks(frameworks).map((f) => f.short_name)} compact />
        <p role="status" aria-live="polite" className="text-sm font-medium" data-testid="framework-count">
          Showing {visible.length} of {plural(frameworks.length, "framework")}.
        </p>
      </div>
      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-lg border border-line" data-testid="framework-list">
        {visible.map((f) => (
          <li
            key={f.id}
            data-framework-id={f.id}
            className="group relative grid grid-cols-1 gap-x-6 gap-y-1 bg-page px-4 py-3 hover:bg-surface focus-within:bg-surface sm:px-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
          >
            <div className="min-w-0">
              <h2 className="text-base font-semibold leading-snug">
                <Link href={`/frameworks/${f.id}/`} className={cardTitleLinkClass}>
                  <span className="text-accent">{f.short_name}</span>
                  <span className="font-normal text-muted"> · </span>
                  {f.name}
                </Link>
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                <span>
                  {f.publisher} · {NATURE_LABEL[f.nature]}
                </span>
                {f.status !== "final" ? <StatusBadge status={f.status} /> : null}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm md:justify-end">
              {f.fsi_lens ? (
                <span className="inline-flex items-center rounded border border-line-strong px-2 py-0.5 text-xs font-medium leading-5">
                  {LENS_LABEL}
                </span>
              ) : null}
              <span className="tabular-nums text-muted">
                {plural(f.requirement_count, "requirement")} · {coverage[f.id] ?? 0}% coverage
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default withQuery(FrameworksListView);
