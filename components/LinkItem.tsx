import Link from "next/link";
import { MappingBadges } from "@/components/MappingMeta";
import { ExternalLink } from "@/components/ui";
import { anchorId } from "@/lib/crosswalk";
import type { RequirementLink } from "@/lib/types";

/** A requirement link with the names needed to display it, resolved at build time. */
export interface LinkRow extends RequirementLink {
  source_framework_name: string;
  source_ref: string;
  source_title: string;
  /** Undefined when the target framework is not in the dataset. */
  target_framework_name?: string;
  targets: { id: string; ref: string; title: string }[];
}

/** One direct link between frameworks. `direction` says which end the current page is. */
export function LinkItem({ link, direction }: { link: LinkRow; direction: "out" | "in" }) {
  return (
    <li className="rounded-md border border-line bg-surface p-3" data-testid="requirement-link" data-origin={link.mapping_origin}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <p className="font-medium">
          {direction === "out" ? (
            <>
              {link.target_framework_name ? (
                <Link href={`/frameworks/${link.target_framework_id}/`} className="link">
                  {link.target_framework_name}
                </Link>
              ) : (
                link.target_framework_id
              )}
              : {link.target_ref}
            </>
          ) : (
            <>
              <Link href={`/frameworks/${link.framework_id}/#${anchorId("req", link.requirement_id)}`} className="link">
                {link.source_framework_name} <span className="font-mono text-sm">{link.source_ref}</span> {link.source_title}
              </Link>{" "}
              cites {link.target_ref}
            </>
          )}
        </p>
        <MappingBadges mapping={link} />
      </div>
      {link.target_scope !== "requirement" ? (
        <p className="mt-2 text-sm text-muted" data-testid="link-scope">
          {link.target_scope === "section"
            ? "Section-level link. The source names the section as a whole, not the individual paragraphs listed here."
            : "Framework-level link. The source names the framework as a whole, not the individual requirements listed here."}
        </p>
      ) : null}
      {link.targets.length > 0 ? (
        <p className="mt-2 text-sm">
          <span className="font-medium">
            {link.target_scope !== "requirement" ? "Requirements that fall under it:" : direction === "out" ? "Requirements under that reference:" : "Requirements on this page:"}
          </span>{" "}
          {link.targets.map((t, i) => (
            <span key={t.id}>
              {i > 0 ? ", " : ""}
              <Link href={`/frameworks/${link.target_framework_id}/#${anchorId("req", t.id)}`} className="link">
                <span className="font-mono text-xs">{t.ref}</span> {t.title}
              </Link>
            </span>
          ))}
        </p>
      ) : null}
      {link.rationale ? (
        <p className="mt-2 text-sm">
          <span className="font-medium">Rationale:</span> {link.rationale}
        </p>
      ) : null}
      {link.note ? (
        <p className="mt-2 border-l-4 border-line-strong pl-3 text-sm" data-testid="link-note">
          <span className="font-medium">Note:</span> {link.note}
        </p>
      ) : null}
      <p className="mt-2 text-sm">
        {link.source_locator ? <span className="text-muted">Where in the source: {link.source_locator}. </span> : null}
        <ExternalLink href={link.source_url}>Source</ExternalLink>
      </p>
    </li>
  );
}
