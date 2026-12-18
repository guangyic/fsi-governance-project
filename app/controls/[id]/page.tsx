import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RiskTiers, StageTags, TopRiskBadge } from "@/components/Badges";
import ControlMappings from "@/components/ControlMappings";
import { MappingBadges } from "@/components/MappingMeta";
import { Breadcrumb, PageHeader } from "@/components/ui";
import {
  anchorId,
  getControl,
  groupMappingsByFramework,
  mappingsForControl,
  plural,
  resolveStages,
  risksForControl,
} from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

type Params = { id: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return getCrosswalk().controls.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params;
  const control = getControl(getCrosswalk().controls, id);
  if (!control) return {};
  return { title: `${control.id} ${control.title}`, description: control.summary };
}

export default async function ControlPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const cw = getCrosswalk();
  const control = getControl(cw.controls, id);
  if (!control) notFound();

  const domain = cw.domains.find((d) => d.id === control.domain);
  const mappings = mappingsForControl(cw.mappings, control.id);
  const groups = groupMappingsByFramework(cw.frameworks, mappings);
  const mappedIds = new Set(groups.map((g) => g.framework.id));
  const notMapped = cw.frameworks.filter((f) => !mappedIds.has(f.id));
  const requirement = new Map(cw.requirements.map((r) => [r.id, r]));
  const risks = risksForControl(cw.risk_taxonomies, control.id);
  const position = cw.controls.findIndex((c) => c.id === control.id);
  const previous = cw.controls[position - 1];
  const next = cw.controls[position + 1];

  return (
    <div>
      <Breadcrumb items={[{ href: "/controls/", label: "Controls" }, { label: control.id }]} />
      <PageHeader
        eyebrow={
          <>
            <span className="font-mono">{control.id}</span> · {domain?.name ?? control.domain}
          </>
        }
        title={control.title}
        intro={control.summary}
      />

      <div className="grid gap-8 md:grid-cols-2">
        <section aria-labelledby="tiers-heading">
          <h2 id="tiers-heading" className="text-xl font-semibold">
            Risk tier applicability
          </h2>
          <div className="mt-3" data-testid="risk-tiers">
            <RiskTiers tiers={control.risk_tier_applicability} />
          </div>
          <p className="mt-2 text-sm text-muted">
            The tiers are an illustrative three-level scale for the AI use case, not a regulatory classification.
          </p>
        </section>
        <section aria-labelledby="evidence-heading">
          <h2 id="evidence-heading" className="text-xl font-semibold">
            Evidence examples
          </h2>
          <ul className="mt-3 list-disc space-y-1 pl-5" data-testid="evidence-examples">
            {control.evidence_examples.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">Synthetic and illustrative.</p>
        </section>
        {cw.lifecycle_stages.length > 0 ? (
          <section aria-labelledby="stages-heading" className="md:col-span-2">
            <h2 id="stages-heading" className="text-xl font-semibold">
              Lifecycle stages
            </h2>
            <div className="mt-3" data-testid="control-stages">
              <StageTags stages={resolveStages(control.lifecycle_stages, cw.lifecycle_stages)} />
            </div>
            <p className="mt-2 text-sm text-muted">
              The stages at which the control mainly operates. The tags are analyst judgement.{" "}
              <Link href="/methodology/#lifecycle" className="link">
                About the lifecycle stages
              </Link>
            </p>
          </section>
        ) : null}
      </div>

      <section aria-labelledby="mappings-heading" className="mt-12">
        <h2 id="mappings-heading" className="text-2xl font-semibold tracking-tight">
          Mappings by framework
        </h2>
        <p className="mt-2 text-muted" data-testid="mapping-summary">
          {mappings.length === 0
            ? "No framework requirement is mapped to this control yet."
            : `${plural(mappings.length, "mapping")} from ${plural(groups.length, "framework")}.`}
        </p>

        <ControlMappings
          groups={groups.map(({ framework: f, mappings: list }) => ({
            framework: {
              id: f.id,
              name: f.name,
              status: f.status,
              publisher: f.publisher,
              version: f.version,
              source_url: f.source_url,
              retrieved_on: f.retrieved_on,
            },
            mappings: list.map((m) => {
              const r = requirement.get(m.requirement_id);
              return {
                ...m,
                requirement: r ? { ref: r.ref, title: r.title, summary: r.summary, verification: r.verification } : undefined,
              };
            }),
          }))}
        />

        {notMapped.length > 0 && mappings.length > 0 ? (
          <p className="mt-8 text-sm text-muted">
            No mapping from: {notMapped.map((f) => f.short_name).join(", ")}.
          </p>
        ) : null}
      </section>

      {cw.risk_taxonomies.length > 0 ? (
        <section aria-labelledby="risks-heading" className="mt-12" data-testid="control-risks">
          <h2 id="risks-heading" className="text-2xl font-semibold tracking-tight">
            Risks this control mitigates
          </h2>
          {risks.length === 0 ? (
            <p className="mt-2 text-muted">No risk in the risk taxonomy lists this control as a mitigating control.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {risks.map(({ taxonomy, risk, link }) => (
                <li key={`${taxonomy.id}|${risk.id}`} className="rounded-lg border border-line p-4" data-testid="control-risk">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <h3 className="font-semibold">
                      <Link href={`/risks/#${anchorId("risk", risk.id)}`} className="link">
                        <span className="mr-1.5 font-mono text-sm">{risk.id}</span>
                        {risk.title}
                      </Link>
                    </h3>
                    <span className="flex flex-wrap gap-1.5">
                      {risk.abs_top_risk ? <TopRiskBadge /> : null}
                      <MappingBadges mapping={link} />
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">{taxonomy.name}</p>
                  <p className="mt-2 max-w-3xl text-sm">
                    <span className="font-medium">Rationale:</span> {link.rationale}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <nav aria-label="Adjacent controls" className="mt-12 flex flex-wrap justify-between gap-3 border-t border-line pt-5 text-sm">
        {previous ? (
          <Link href={`/controls/${previous.id}/`} className="link inline-block py-1">
            <span aria-hidden="true">← </span>
            <span className="sr-only">Previous control: </span>
            {previous.id} {previous.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/controls/${next.id}/`} className="link inline-block py-1 text-right">
            <span className="sr-only">Next control: </span>
            {next.id} {next.title}
            <span aria-hidden="true"> →</span>
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
