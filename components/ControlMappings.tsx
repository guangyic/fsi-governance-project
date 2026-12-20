import { CoverageBadge, ExceptionBadges } from "@/components/Badges";
import { MappingDetail, MappingDetailList } from "@/components/MappingDetail";
import { ExpandableRow } from "@/components/ui";
import { anchorId, coverageCell } from "@/lib/crosswalk";
import type { Framework, Mapping, Requirement } from "@/lib/types";

export interface ControlMappingGroup {
  framework: Pick<Framework, "id" | "name" | "short_name" | "status">;
  mappings: (Mapping & { requirement?: Pick<Requirement, "ref" | "title" | "summary" | "verification"> })[];
}

/** Rows start open when this many frameworks or fewer map to the control; otherwise they start closed. */
export const OPEN_ROWS_UP_TO = 4;

/**
 * "Which frameworks ask for this": one row per framework. At rest the row shows the framework, its
 * strongest coverage level, any exception, and the requirement references as plain text. Open, it
 * shows each mapping's requirement, summary, rationale, and labels, with the links.
 */
export default function ControlMappings({ groups, listId }: { groups: ControlMappingGroup[]; listId: string }) {
  if (groups.length === 0) return null;
  const open = groups.length <= OPEN_ROWS_UP_TO;
  return (
    <ul id={listId} className="divide-y divide-line rounded-lg border border-line">
      {groups.map(({ framework: f, mappings: list }) => {
        const disputed = list.some((m) => m.review_status === "disputed");
        return (
          <li key={f.id}>
            <ExpandableRow
              id={anchorId("fw", f.id)}
              testId="framework-group"
              data-framework-id={f.id}
              defaultOpen={open}
              summary={
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold" title={f.name}>
                    {f.short_name}
                  </span>
                  <CoverageBadge level={coverageCell(list).level} />
                  <ExceptionBadges status={f.status} review_status={disputed ? "disputed" : undefined} />
                  <span className="text-sm text-muted">
                    <span className="sr-only">Requirements: </span>
                    {list.map((m) => m.requirement?.ref ?? m.requirement_id).join(", ")}
                  </span>
                </span>
              }
            >
              <p className="text-sm text-muted">{f.name}</p>
              <MappingDetailList className="mt-2" label={`Requirements of ${f.short_name} mapped to this control`}>
                {list.map((m) => {
                  const r = m.requirement;
                  return (
                    <MappingDetail
                      key={m.requirement_id}
                      href={`/frameworks/${f.id}/#${anchorId("req", m.requirement_id)}`}
                      itemId={r?.ref ?? m.requirement_id}
                      itemTitle={r?.title}
                      summary={r?.summary}
                      rationale={m.rationale}
                      mapping={m}
                      verification={r?.verification}
                      sourceUrl={m.source_url}
                    />
                  );
                })}
              </MappingDetailList>
            </ExpandableRow>
          </li>
        );
      })}
    </ul>
  );
}
