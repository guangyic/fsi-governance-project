import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NATURE_LABEL, NatureBadge, StatusBadge } from "@/components/Badges";
import { LinkItem, type LinkRow } from "@/components/LinkItem";
import RequirementsExplorer, { type RequirementRow } from "@/components/RequirementsExplorer";
import { ExternalLink, FactList, PageBody, PageHeader, PageHelp, disclosureClass } from "@/components/ui";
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
    <div className="grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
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
    <>
      <PageHeader
        breadcrumb={[{ href: "/frameworks/", label: "Frameworks" }, { label: fw.short_name }]}
        eyebrow={fw.short_name}
        title={fw.name}
        intro={
          <>
            {fw.publisher} · {fw.jurisdiction}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={fw.status} />
          <NatureBadge nature={fw.nature} />
          {fw.fsi_lens ? (
            <span className="inline-flex items-center rounded border border-line-strong px-2 py-0.5 text-xs font-medium leading-5">
              Singapore core 5
            </span>
          ) : null}
        </div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <FactList
            facts={[
              { label: rows.length === 1 ? "Requirement" : "Requirements", value: rows.length },
              { label: fwMappings.length === 1 ? "Mapping" : "Mappings", value: fwMappings.length },
              { label: "Canonical controls covered", value: `${coverage.covered} of ${coverage.total} (${coverage.percent}%)` },
            ]}
          />
          <a href="#requirements-heading" className="link inline-block py-1 text-sm font-medium">
            Jump to requirements
          </a>
        </div>
        <div className="mt-5">
          <PageHelp guideHref="/guide/#read-frameworks" guideLabel="reading a framework">
            <ul>
              <li>
                &ldquo;About this framework&rdquo; gives the version, status, official source, and the date the source was
                checked. Coverage counts the canonical controls this framework maps to in full or in part.
              </li>
              <li>
                Each requirement lists the canonical controls it maps to. The labels on a mapping say who made it, how much
                of the control the requirement asks for, how firm the basis is, and whether a reviewer agreed.
              </li>
              <li>
                Links to other frameworks are direct cross-references between frameworks. Their origin label says whether
                the framework&rsquo;s own authors published them.
              </li>
            </ul>
          </PageHelp>
        </div>
      </PageHeader>

      <PageBody>
        <nav aria-label="Switch framework" className="mb-10">
          <p className="mb-2 text-sm font-medium text-muted" aria-hidden="true">
            Switch framework
          </p>
          <ul className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0">
            {cw.frameworks.map((f) => (
              <li key={f.id} className="shrink-0">
                <Link
                  href={`/frameworks/${f.id}/`}
                  aria-current={f.id === fw.id ? "page" : undefined}
                  className={`inline-flex min-h-9 items-center whitespace-nowrap rounded-md border px-2.5 py-1 text-sm font-medium ${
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

        <section aria-labelledby="about-heading" className="mb-14">
          <h2 id="about-heading" className="text-2xl font-semibold tracking-tight">
            About this framework
          </h2>
          <p className="mt-3 max-w-3xl">{fw.description}</p>
          <dl className="mt-5 max-w-5xl divide-y divide-line border-y border-line" data-testid="framework-meta">
            <Row term="Publisher">{fw.publisher}</Row>
            <Row term="Jurisdiction">{fw.jurisdiction}</Row>
            <Row term="Version">{fw.version}</Row>
            <Row term="Status">
              <StatusBadge status={fw.status} />
              {fw.status_note ? <p className="mt-1.5 max-w-3xl text-sm">{fw.status_note}</p> : null}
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
                <details className="mt-1.5">
                  <summary className={disclosureClass}>{plural(fw.additional_sources.length, "further source")}</summary>
                  <ul className="mt-2 space-y-1 text-sm">
                    {fw.additional_sources.map((s) => (
                      <li key={s.url}>
                        <ExternalLink href={s.url}>{s.title}</ExternalLink>
                        {s.kind ? <span className="text-muted"> ({s.kind} source)</span> : null}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </Row>
            {fw.timeline?.length ? (
              <Row term="Timeline">
                <details>
                  <summary className={disclosureClass}>{plural(fw.timeline.length, "dated event")}</summary>
                  <ol className="mt-2 space-y-1.5">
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
                </details>
              </Row>
            ) : null}
            {fw.change_notes?.length ? (
              <Row term="Change notes">
                <details>
                  <summary className={disclosureClass}>
                    {plural(fw.change_notes.length, "change note")}
                  </summary>
                  <ul className="mt-2 max-w-3xl list-disc space-y-1 pl-5 text-sm">
                    {fw.change_notes.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </details>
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
          <h2 id="requirements-heading" className="scroll-mt-4 text-2xl font-semibold tracking-tight">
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
      </PageBody>
    </>
  );
}
