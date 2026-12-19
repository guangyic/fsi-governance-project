"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CoverageBadge, StatusBadge, VerificationBadge } from "@/components/Badges";
import { OriginFilterControl } from "@/components/Filters";
import { MappingBadges } from "@/components/MappingMeta";
import { ExternalLink } from "@/components/ui";
import {
  anchorId,
  countByOrigin,
  coverageCell,
  filterByOrigin,
  formatDate,
  plural,
  type OriginFilter,
} from "@/lib/crosswalk";
import type { Framework, Mapping, Requirement } from "@/lib/types";

export interface ControlMappingGroup {
  framework: Pick<Framework, "id" | "name" | "status" | "publisher" | "version" | "source_url" | "retrieved_on">;
  mappings: (Mapping & { requirement?: Pick<Requirement, "ref" | "title" | "summary" | "verification"> })[];
}

export default function ControlMappings({ groups }: { groups: ControlMappingGroup[] }) {
  const [origin, setOrigin] = useState<OriginFilter>("all");
  const all = useMemo(() => groups.flatMap((g) => g.mappings), [groups]);
  const visible = groups
    .map((g) => ({ ...g, mappings: filterByOrigin(g.mappings, origin) }))
    .filter((g) => g.mappings.length > 0);
  const shown = visible.reduce((n, g) => n + g.mappings.length, 0);

  if (all.length === 0) return null;

  return (
    <div>
      <div className="mt-4 space-y-2">
        <OriginFilterControl value={origin} onChange={setOrigin} counts={countByOrigin(all)} />
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span role="status" aria-live="polite" className="text-muted" data-testid="control-mapping-count">
            Showing {shown} of {plural(all.length, "mapping")}.
          </span>
          <Link href="/guide/#labels" className="link">
            What the labels on a mapping mean
          </Link>
        </p>
      </div>

      {visible.length === 0 ? <p className="mt-4">No {origin} mappings for this control.</p> : null}

      <div className="mt-6 space-y-10">
        {visible.map(({ framework: f, mappings: list }) => (
          <section key={f.id} aria-labelledby={anchorId("fw", f.id)} data-testid="framework-group">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line pb-2">
              <h3 id={anchorId("fw", f.id)} className="scroll-mt-4 text-xl font-semibold">
                <Link href={`/frameworks/${f.id}/`} className="link">
                  {f.name}
                </Link>
              </h3>
              <StatusBadge status={f.status} />
              <CoverageBadge level={coverageCell(list).level} prefix="Coverage:" />
            </div>
            <p className="mt-2 text-sm text-muted">
              {f.publisher}, version {f.version}. <ExternalLink href={f.source_url}>Official source</ExternalLink>, retrieved{" "}
              <time dateTime={f.retrieved_on}>{formatDate(f.retrieved_on)}</time>.
            </p>
            <ul className="mt-3 space-y-3">
              {list.map((m) => {
                const r = m.requirement;
                return (
                  <li
                    key={m.requirement_id}
                    className="rounded-lg border border-line p-4"
                    data-testid="mapping"
                    data-origin={m.mapping_origin}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <h4 className="font-semibold">
                        <Link href={`/frameworks/${f.id}/#${anchorId("req", m.requirement_id)}`} className="link">
                          <span className="mr-1.5 font-mono text-sm">{r?.ref ?? m.requirement_id}</span>
                          {r?.title}
                        </Link>
                      </h4>
                      <MappingBadges mapping={m} />
                    </div>
                    {r ? <p className="mt-2 max-w-3xl text-sm">{r.summary}</p> : null}
                    <p className="mt-2 max-w-3xl text-sm">
                      <span className="font-medium">Rationale:</span> {m.rationale}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                      {r ? <VerificationBadge verification={r.verification} /> : null}
                      <ExternalLink href={m.source_url}>Source</ExternalLink>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
