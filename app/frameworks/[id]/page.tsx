import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NATURE_LABEL, StatusBadge } from "@/components/Badges";
import { LinkItem, type LinkRow } from "@/components/LinkItem";
import RequirementsExplorer, { type RequirementRow } from "@/components/RequirementsExplorer";
import { Breadcrumb, ExternalLink, PageHeader } from "@/components/ui";
import {
  buildCoverageIndex,
  formatDate,
  frameworkCoverage,
  getFramework,
  incomingLinks,
  linksForRequirement,
  mappingsForFramework,
  mappingsForRequirement,
  plural,
  requirementsForFramework,
} from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

type Params = { id: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return getCrosswalk().frameworks.map((f) => ({ id: f.id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params;
  const fw = getFramework(getCrosswalk().frameworks, id);
  if (!fw) return {};
  return {
    title: fw.name,
    description: `Requirements of ${fw.name} (${fw.publisher}, version ${fw.version}) and the canonical controls they map to.`,
  };
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[11rem_1fr]">
      <dt className="text-sm font-medium text-muted">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default async function FrameworkPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const cw = getCrosswalk();
  const fw = getFramework(cw.frameworks, id);
  if (!fw) notFound();

  const controlTitle = new Map(cw.controls.map((c) => [c.id, c.title]));
  const fwMappings = mappingsForFramework(cw.mappings, fw.id);
  const unmappedReason = new Map(
    cw.unmapped.filter((u) => u.framework_id === fw.id).map((u) => [u.requirement_id, u.reason]),
  );
  const frameworkName = new Map(cw.frameworks.map((f) => [f.id, f.short_name]));
  const requirementById = new Map(cw.requirements.map((r) => [r.id, r]));
  const linkRows: LinkRow[] = cw.requirement_links
    .filter((l) => l.framework_id === fw.id || l.target_framework_id === fw.id)
    .map((l) => {
      const source = requirementById.get(l.requirement_id);
      return {
        ...l,
        source_framework_name: frameworkName.get(l.framework_id) ?? l.framework_id,
        source_ref: source?.ref ?? l.requirement_id,
        source_title: source?.title ?? "",
        target_framework_name: frameworkName.get(l.target_framework_id),
        targets: l.target_requirement_ids.flatMap((id) => {
          const t = requirementById.get(id);
          return t ? [{ id, ref: t.ref, title: t.title }] : [];
        }),
      };
    });
  const outgoing = linkRows.filter((l) => l.framework_id === fw.id);
  const incoming = incomingLinks(linkRows, fw.id);
  const rows: RequirementRow[] = requirementsForFramework(cw.requirements, fw.id).map((r) => ({
    ...r,
    links: linksForRequirement(outgoing, r.id),
    mappings: mappingsForRequirement(fwMappings, r.id).map((m) => ({
      ...m,
      control_title: controlTitle.get(m.control_id) ?? "",
    })),
    unmapped_reason: unmappedReason.get(r.id),
  }));
  const coverage = frameworkCoverage(buildCoverageIndex(fwMappings), fw.id, cw.controls);
  const unmappedCount = rows.filter((r) => r.mappings.length === 0).length;

  return (
    <div>
      <Breadcrumb items={[{ href: "/frameworks/", label: "Frameworks" }, { label: fw.short_name }]} />
      <PageHeader title={fw.name} intro={fw.description} />

      <nav aria-label="Switch framework" className="mb-8">
        <ul className="flex flex-wrap gap-1.5">
          {cw.frameworks.map((f) => (
            <li key={f.id}>
              <Link
                href={`/frameworks/${f.id}/`}
                aria-current={f.id === fw.id ? "page" : undefined}
                className={`inline-flex min-h-8 items-center rounded-md border px-2.5 py-1 text-sm font-medium ${
                  f.id === fw.id
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line-strong bg-page text-ink hover:bg-surface"
                }`}
              >
                {f.short_name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="about-heading" className="mb-10">
        <h2 id="about-heading" className="text-2xl font-semibold tracking-tight">
          About this framework
        </h2>
        <dl className="mt-3 divide-y divide-line border-y border-line" data-testid="framework-meta">
          <Row term="Publisher">{fw.publisher}</Row>
          <Row term="Jurisdiction">{fw.jurisdiction}</Row>
          <Row term="Version">{fw.version}</Row>
          <Row term="Status">
            <StatusBadge status={fw.status} />
            {fw.status_note ? <p className="mt-1.5 text-sm">{fw.status_note}</p> : null}
          </Row>
          <Row term="Nature">{NATURE_LABEL[fw.nature]}</Row>
          {fw.published_on ? <Row term="Published">{formatDate(fw.published_on)}</Row> : null}
          {fw.effective_on ? <Row term="Effective">{formatDate(fw.effective_on)}</Row> : null}
          <Row term="Source">
            <ExternalLink href={fw.source_url}>Official source</ExternalLink>
            <span className="text-sm text-muted">
              {" "}
              (retrieved <time dateTime={fw.retrieved_on}>{formatDate(fw.retrieved_on)}</time>)
            </span>
            {fw.additional_sources?.length ? (
              <ul className="mt-1.5 space-y-1 text-sm">
                {fw.additional_sources.map((s) => (
                  <li key={s.url}>
                    <ExternalLink href={s.url}>{s.title}</ExternalLink>
                    {s.kind ? <span className="text-muted"> ({s.kind} source)</span> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </Row>
          {fw.change_notes?.length ? (
            <Row term="Change notes">
              <ul className="list-disc space-y-1 pl-5">
                {fw.change_notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </Row>
          ) : null}
          {fw.timeline?.length ? (
            <Row term="Timeline">
              <ol className="space-y-1.5">
                {fw.timeline.map((t) => (
                  <li key={`${t.date}-${t.event}`} className="grid gap-x-3 sm:grid-cols-[9.5rem_1fr]">
                    <time dateTime={t.date} className="font-medium tabular-nums">
                      {formatDate(t.date)}
                    </time>
                    <span>
                      {t.event}
                      {t.verification ? <span className="text-sm text-muted"> ({t.verification} source)</span> : null}
                      {t.source_url ? (
                        <>
                          {" "}
                          <ExternalLink href={t.source_url}>Source</ExternalLink>
                        </>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ol>
            </Row>
          ) : null}
          <Row term="Content policy">
            {fw.content_policy === "ids-and-titles-only" ? (
              <p data-testid="content-policy-note">
                <strong>Identifiers and titles only.</strong> The source text is not freely available, so this dataset
                holds only clause and control identifiers, short titles, and our own one-line summaries. Refer to your
                licensed copy for the text.
              </p>
            ) : (
              <p>Paraphrased summaries in our own words, with links to the source.</p>
            )}
          </Row>
          <Row term="Coverage">
            Maps to {coverage.covered} of {plural(coverage.total, "canonical control")} ({coverage.percent}%).{" "}
            <Link href="/methodology/#coverage" className="link text-sm">
              How coverage is computed
            </Link>
          </Row>
        </dl>
      </section>

      <section aria-labelledby="requirements-heading">
        <h2 id="requirements-heading" className="text-2xl font-semibold tracking-tight">
          Requirements and mapped controls
        </h2>
        <p className="mb-5 mt-2 max-w-3xl text-muted">
          {plural(rows.length, "requirement")} and {plural(fwMappings.length, "mapping")}.
          {unmappedCount > 0
            ? ` ${unmappedCount === 1 ? "1 requirement is" : `${unmappedCount} requirements are`} not mapped to any control; the reason is shown with each.`
            : ""}
        </p>
        <RequirementsExplorer requirements={rows} />
      </section>

      {incoming.length > 0 ? (
        <section aria-labelledby="incoming-heading" className="mt-12" data-testid="incoming-links">
          <h2 id="incoming-heading" className="text-2xl font-semibold tracking-tight">
            Links from other frameworks
          </h2>
          <p className="mb-4 mt-2 max-w-3xl text-muted">
            {plural(incoming.length, "direct link")} from requirements of other frameworks to {fw.short_name}. Where a
            note says that the source cites an earlier numbering, the reference shown here is the current one and the
            earlier one is kept in the note.
          </p>
          <ul className="space-y-2">
            {incoming.map((l) => (
              <LinkItem key={`${l.requirement_id}|${l.target_ref}`} link={l} direction="in" />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
