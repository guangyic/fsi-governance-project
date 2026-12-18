"use client";

import Link from "next/link";
import { NatureBadge, StatusBadge } from "@/components/Badges";
import { LensToggle, lensIsOn, withQuery, type QueryState } from "@/components/query";
import { cardClass } from "@/components/ui";
import { applyLens, formatDate, fsiLensFrameworks, plural } from "@/lib/crosswalk";
import type { Framework } from "@/lib/types";

function FrameworksListView({ frameworks, query }: { frameworks: Framework[]; query: QueryState }) {
  const lensOn = lensIsOn(query);
  const visible = applyLens(frameworks, lensOn);
  return (
    <div>
      <div className="mb-5 space-y-3">
        <LensToggle query={query} lensNames={fsiLensFrameworks(frameworks).map((f) => f.short_name)} />
        <p role="status" aria-live="polite" className="text-sm text-muted" data-testid="framework-count">
          Showing {visible.length} of {plural(frameworks.length, "framework")}.
        </p>
      </div>
      <ul className="grid gap-3 md:grid-cols-2" data-testid="framework-list">
        {visible.map((f) => (
          <li key={f.id} data-framework-id={f.id} className={`${cardClass} relative hover:bg-surface focus-within:bg-surface`}>
            <h2 className="text-lg font-semibold">
              <Link href={`/frameworks/${f.id}/`} className="link after:absolute after:inset-0 after:content-['']">
                {f.name}
              </Link>
            </h2>
            <p className="mt-1 text-sm text-muted">
              {f.publisher} · {f.jurisdiction} · Version {f.version}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <StatusBadge status={f.status} />
              <NatureBadge nature={f.nature} />
              {f.fsi_lens ? (
                <span className="inline-flex items-center rounded border border-line-strong px-2 py-0.5 text-xs font-medium leading-5">
                  FSI lens
                </span>
              ) : null}
            </div>
            <p className="mt-3 text-sm text-muted">
              {plural(f.requirement_count, "requirement")}, {plural(f.mapping_count, "mapping")}. Source retrieved{" "}
              {formatDate(f.retrieved_on)}.
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default withQuery(FrameworksListView);
