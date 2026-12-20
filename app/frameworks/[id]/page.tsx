import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NATURE_LABEL, StatusBadge } from "@/components/Badges";
import { LinkItem, type LinkRow } from "@/components/LinkItem";
import RequirementsExplorer, { type RequirementRow } from "@/components/RequirementsExplorer";
import { ClampedText } from "@/components/frameworks/ClampedText";
import { FrameworkStats } from "@/components/frameworks/FrameworkStats";
import { FrameworkSwitcher } from "@/components/frameworks/FrameworkSwitcher";
import { Disclosure, ExternalLink, PageBody, PageHeader, buttonClass } from "@/components/ui";
import {
  buildCoverageIndex,
  formatDate,
  frameworkCoverage,
  fsiLensFrameworks,
  getFramework,
  incomingLinks,
  linksForRequirement,
  mappingsForFramework,
  mappingsForRequirement,
  plural,
  requirementsForFramework,
} from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import { LENS_LABEL } from "@/lib/site";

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
    description: `Requirements of ${fw.name} (${fw.publisher}, version ${fw.version}) and the controls they map to.`,
  };
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <dt className="text-sm font-medium text-muted">{term}</dt>
      <dd className="min-w-0">{children}</dd>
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
  const idsOnly = fw.content_policy === "ids-and-titles-only";
  // On a phone the line splits in two: "Version, status, and sources" joins "Read more", and the official source
  // with its retrieval date takes the next line whole. From sm up it is one line.
  const sourceLine = (
    <p className="contents text-sm text-muted" data-testid="framework-source">
      <span className="max-sm:order-2 max-sm:basis-full">
        <ExternalLink href={fw.source_url}>Official source</ExternalLink> · retrieved{" "}
        <time dateTime={fw.retrieved_on}>{formatDate(fw.retrieved_on)}</time>
      </span>
      <span className="max-sm:order-1">
        <span aria-hidden="true" className="max-sm:hidden">
          ·{" "}
        </span>
        <a href="#framework-details" className="link">
          Version, status, and sources
        </a>
      </span>
    </p>
  );

  return (
    <>
      <PageHeader
        breadcrumb={[{ href: "/frameworks/", label: "Frameworks" }, { label: fw.short_name }]}
        title={fw.name}
        compact
        intro={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              {fw.publisher} · {fw.jurisdiction}
            </span>
            {fw.status !== "final" ? <StatusBadge status={fw.status} /> : null}
          </span>
        }
      >
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2 sm:gap-y-3">
          <FrameworkStats
            requirements={rows.length}
            mappings={fwMappings.length}
            covered={`${coverage.covered} of ${coverage.total} (${coverage.percent}%)`}
          />
          <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:gap-4 lg:ml-auto">
            <Link href={`/gap/?baseline=${fw.id}`} className={`${buttonClass} shrink-0 max-sm:px-3`} data-testid="compare-framework">
              Compare with another framework
            </Link>
            <FrameworkSwitcher current={fw.id} frameworks={cw.frameworks.map(({ id, short_name }) => ({ id, short_name }))} />
          </div>
        </div>
        {fw.description ? (
          <ClampedText text={fw.description} className="mt-2 sm:mt-4" footer={sourceLine} />
        ) : (
          <div className="mt-3 flex flex-wrap gap-x-1 gap-y-1 text-sm text-muted sm:mt-4">{sourceLine}</div>
        )}
        {idsOnly ? (
          <p className="mt-2 max-w-3xl text-sm" data-testid="content-policy-note">
            <strong>Identifiers and titles only.</strong> The source text is not freely available. The dataset holds only
            clause and control IDs, short titles, and the project&rsquo;s own one-line summaries. Read your licensed copy
            for the text.
          </p>
        ) : null}
      </PageHeader>

      <PageBody className="space-y-10 pt-4! sm:pt-8!">
        <section aria-labelledby="requirements-heading">
          <RequirementsExplorer requirements={rows} frameworkSourceUrl={fw.source_url} headingId="requirements-heading" />
        </section>

        <div className="space-y-2">
          <Disclosure id="framework-details" title="Version, status, and sources" level={2}>
            <dl className="max-w-5xl divide-y divide-line" data-testid="framework-meta">
              <Row term="Publisher">{fw.publisher}</Row>
              <Row term="Jurisdiction">{fw.jurisdiction}</Row>
              <Row term="Version">{fw.version}</Row>
              <Row term="Status">
                <StatusBadge status={fw.status} />
                {fw.status_note ? <p className="mt-1.5 max-w-3xl text-sm">{fw.status_note}</p> : null}
              </Row>
              <Row term="Nature">{NATURE_LABEL[fw.nature]}</Row>
              {fw.fsi_lens ? (
                <Row term={LENS_LABEL}>
                  Yes: one of the {fsiLensFrameworks(cw.frameworks).length} frameworks in this preset.
                </Row>
              ) : null}
              {fw.published_on ? <Row term="Published">{formatDate(fw.published_on)}</Row> : null}
              {fw.effective_on ? <Row term="Effective">{formatDate(fw.effective_on)}</Row> : null}
              <Row term="Source">
                <ExternalLink href={fw.source_url}>Official source</ExternalLink>
                <span className="text-sm text-muted">
                  {" "}
                  (retrieved {formatDate(fw.retrieved_on)})
                </span>
              </Row>
              {fw.additional_sources?.length ? (
                <Row term="Further sources">
                  <ul className="space-y-1 text-sm">
                    {fw.additional_sources.map((s) => (
                      <li key={s.url}>
                        <ExternalLink href={s.url}>{s.title}</ExternalLink>
                        {s.kind ? <span className="text-muted"> ({s.kind} source)</span> : null}
                      </li>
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
              {fw.change_notes?.length ? (
                <Row term="Change notes">
                  <ul className="max-w-3xl list-disc space-y-1 pl-5 text-sm">
                    {fw.change_notes.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </Row>
              ) : null}
              <Row term="Content policy">
                {idsOnly
                  ? "Identifiers and titles only, with the project's own one-line summaries."
                  : "Summaries in the project's own words, with links to the source."}
              </Row>
              <Row term="Coverage">
                Maps to {coverage.covered} of {plural(coverage.total, "control")} ({coverage.percent}%).{" "}
                <Link href="/methodology/#coverage" className="link text-sm">
                  How coverage is computed
                </Link>
              </Row>
            </dl>
          </Disclosure>

          {incoming.length > 0 ? (
            <Disclosure
              id="incoming-links"
              title="Links from other frameworks"
              count={incoming.length}
              level={2}
              testId="incoming-links"
            >
              <p className="mb-4 max-w-3xl text-sm text-muted">
                {plural(incoming.length, "link")} from requirements of other frameworks to {fw.short_name}. Where a source cites
                an earlier numbering, the link shows the current reference and its note keeps the earlier one.
              </p>
              <ul className="space-y-2">
                {incoming.map((l) => (
                  <LinkItem key={`${l.requirement_id}|${l.target_ref}`} link={l} direction="in" />
                ))}
              </ul>
            </Disclosure>
          ) : null}
        </div>
      </PageBody>
    </>
  );
}
