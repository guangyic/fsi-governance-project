"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { VerificationBadge } from "@/components/Badges";
import { OriginFilterControl } from "@/components/Filters";
import { LinkItem, type LinkRow } from "@/components/LinkItem";
import { MappingBadges } from "@/components/MappingMeta";
import { ExternalLink, JumpNav, inputClass, labelClass, toolbarClass } from "@/components/ui";
import {
  anchorId,
  countByOrigin,
  filterByOrigin,
  groupRequirementsBySection,
  matchesQuery,
  plural,
  type OriginFilter,
} from "@/lib/crosswalk";
import type { Mapping, Requirement } from "@/lib/types";

export interface RequirementRow extends Requirement {
  mappings: (Mapping & { control_title: string })[];
  /** Direct links from this requirement to other frameworks. */
  links: LinkRow[];
  /** Set when the requirement is listed under `unmapped`. */
  unmapped_reason?: string;
}

export default function RequirementsExplorer({ requirements }: { requirements: RequirementRow[] }) {
  const [text, setText] = useState("");
  const [origin, setOrigin] = useState<OriginFilter>("all");
  const inputId = useId();

  const counts = useMemo(
    () => countByOrigin(requirements.flatMap((r) => [...r.mappings, ...r.links])),
    [requirements],
  );

  const visible = useMemo(
    () =>
      requirements
        .map((r) => ({ ...r, mappings: filterByOrigin(r.mappings, origin), links: filterByOrigin(r.links, origin) }))
        // With an origin selected, only requirements that have a mapping or link of that origin are listed.
        .filter((r) => origin === "all" || r.mappings.length + r.links.length > 0)
        .filter((r) =>
          matchesQuery(text, [
            r.ref,
            r.title,
            r.summary,
            r.section,
            r.unmapped_reason,
            ...r.mappings.flatMap((m) => [m.control_id, m.control_title, m.rationale]),
            ...r.links.flatMap((l) => [l.target_framework_name, l.target_ref, l.note]),
          ]),
        ),
    [requirements, text, origin],
  );
  const sections = groupRequirementsBySection(visible);

  return (
    <div>
      <div className={`${toolbarClass} grid grid-cols-1 gap-4 md:grid-cols-2 md:items-end md:gap-8`}>
        <div>
          <label htmlFor={inputId} className={labelClass}>
            Filter requirements
          </label>
          <input
            id={inputId}
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="For example: oversight, inventory, CC-GOV"
            className={inputClass}
            autoComplete="off"
          />
        </div>
        <div>
          <OriginFilterControl value={origin} onChange={setOrigin} counts={counts} />
          <p className="mt-1.5 text-sm">
            <Link href="/guide/#labels" className="link">
              What the labels on a mapping mean
            </Link>
          </p>
        </div>
      </div>
      <p role="status" aria-live="polite" className="mb-6 mt-5 text-sm font-medium" data-testid="requirement-count">
        Showing {visible.length} of {plural(requirements.length, "requirement")}
        {origin === "all" ? "." : `, with ${origin} mappings and links only.`}
      </p>

      {visible.length === 0 ? (
        <p>No requirements match these filters. Clear the filter box or choose All under mapping origin to see more.</p>
      ) : null}

      <div className={sections.length > 1 ? "grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10" : ""}>
        {sections.length > 1 ? (
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
            <JumpNav
              label="Sections"
              heading="Sections"
              items={sections.map((g) => ({
                key: g.section,
                href: `#${anchorId("section", g.section)}`,
                label: g.section,
                count: g.requirements.length,
              }))}
            />
          </div>
        ) : null}
        <div className="min-w-0 space-y-10">
          {sections.map((group) => (
            <section key={group.section} aria-labelledby={anchorId("section", group.section)}>
              <h3 id={anchorId("section", group.section)} className="scroll-mt-4 border-b border-line pb-2 text-xl font-semibold">
                {group.section}{" "}
                <span className="text-sm font-normal text-muted">({plural(group.requirements.length, "requirement")})</span>
              </h3>
              <ul className="divide-y divide-line">
                {group.requirements.map((r) => (
                  <li key={r.id} id={anchorId("req", r.id)} className="scroll-mt-4 py-5" data-testid="requirement">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <h4 className="text-base font-semibold">
                        <span className="mr-2 font-mono text-sm text-muted">{r.ref}</span>
                        {r.title}
                      </h4>
                      <VerificationBadge verification={r.verification} />
                    </div>
                    <p className="mt-1.5 max-w-3xl">{r.summary}</p>
                    {r.notes ? <p className="mt-1.5 max-w-3xl text-sm text-muted">Note: {r.notes}</p> : null}
                    <p className="mt-1.5 text-sm">
                      <ExternalLink href={r.source_url}>Source for {r.ref}</ExternalLink>
                    </p>

                    {r.mappings.length > 0 ? (
                      <ul className="mt-3 space-y-2" aria-label={`Canonical controls mapped to ${r.ref}`}>
                        {r.mappings.map((m) => (
                          <li
                            key={m.control_id}
                            className="rounded-md border border-line bg-surface p-3"
                            data-testid="mapping"
                            data-origin={m.mapping_origin}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                              <Link href={`/controls/${m.control_id}/`} className="link font-medium">
                                <span className="font-mono text-sm">{m.control_id}</span> {m.control_title}
                              </Link>
                              <MappingBadges mapping={m} />
                            </div>
                            <p className="mt-2 text-sm">
                              <span className="font-medium">Rationale:</span> {m.rationale}
                            </p>
                            {m.source_url !== r.source_url ? (
                              <p className="mt-1 text-sm">
                                <ExternalLink href={m.source_url}>Mapping source</ExternalLink>
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : origin === "all" ? (
                      <p className="mt-3 rounded-md border border-dashed border-line-strong p-3 text-sm" data-testid="unmapped">
                        <span className="font-medium">Not mapped to a canonical control.</span>{" "}
                        {r.unmapped_reason ? `Reason: ${r.unmapped_reason}` : "No canonical control has been mapped to this requirement."}
                      </p>
                    ) : null}

                    {r.links.length > 0 ? (
                      <div className="mt-4">
                        <h5 className="text-sm font-semibold">Links to other frameworks</h5>
                        <ul className="mt-1.5 space-y-2">
                          {r.links.map((l) => (
                            <LinkItem key={`${l.target_framework_id}|${l.target_ref}`} link={l} direction="out" />
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
