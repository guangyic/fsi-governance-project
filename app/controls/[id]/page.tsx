import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ControlMappings from "@/components/ControlMappings";
import { InlineList } from "@/components/controls/InlineList";
import { linkChipClass } from "@/components/controls/parts";
import { ExpandAll, FactList, PageBody, PageHeader, PageHelp } from "@/components/ui";
import {
  anchorId,
  buildCoverageIndex,
  controlAgreement,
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

const ROWS_ID = "framework-rows";

export default async function ControlPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const cw = getCrosswalk();
  const control = getControl(cw.controls, id);
  if (!control) notFound();

  const domain = cw.domains.find((d) => d.id === control.domain);
  const mappings = mappingsForControl(cw.mappings, control.id);
  const groups = groupMappingsByFramework(cw.frameworks, mappings);
  // The same count as the control library and the matrix: frameworks that cover the control in full or in part.
  const agreement = controlAgreement(buildCoverageIndex(mappings), cw.frameworks, control.id);
  const mappedIds = new Set(groups.map((g) => g.framework.id));
  const notMapped = cw.frameworks.filter((f) => !mappedIds.has(f.id));
  const requirement = new Map(cw.requirements.map((r) => [r.id, r]));
  const risks = risksForControl(cw.risk_taxonomies, control.id);
  const stages = resolveStages(control.lifecycle_stages, cw.lifecycle_stages);
  const position = cw.controls.findIndex((c) => c.id === control.id);
  const previous = cw.controls[position - 1];
  const next = cw.controls[position + 1];

  return (
    <>
      <PageHeader
        breadcrumb={[
          { href: "/controls/", label: "Controls" },
          ...(domain ? [{ href: `/controls/#domain-${domain.id}`, label: domain.name }] : []),
          { label: control.id },
        ]}
        title={control.title}
        intro={control.summary}
      >
        <FactList
          facts={[
            { label: mappings.length === 1 ? "Mapping" : "Mappings", value: mappings.length },
            { label: "Frameworks covering it", value: `${agreement.covering} of ${agreement.total}` },
            ...(risks.length > 0 ? [{ label: risks.length === 1 ? "Risk mitigated" : "Risks mitigated", value: risks.length }] : []),
          ]}
        />
        <dl className="mt-4 space-y-1 text-sm">
          <div>
            <dt className="inline font-medium">
              <Link href="/guide/#term-risk-tier" className="link">
                Risk tiers
              </Link>
              :{" "}
            </dt>
            <dd className="inline">
              <InlineList testId="risk-tiers" items={control.risk_tier_applicability.map((t) => ({ key: t, label: t }))} />
            </dd>
          </div>
          {cw.lifecycle_stages.length > 0 ? (
            <div>
              <dt className="inline font-medium">
                <Link href="/methodology/#lifecycle" className="link">
                  Lifecycle stages
                </Link>
                :{" "}
              </dt>
              <dd className="inline">
                {stages.length === 0 ? (
                  <span data-testid="control-stages">Not stage specific</span>
                ) : (
                  <InlineList testId="control-stages" items={stages.map((s) => ({ key: s.id, label: `${s.number} ${s.name}` }))} />
                )}
              </dd>
            </div>
          ) : null}
        </dl>
      </PageHeader>

      <PageBody className="space-y-10 pt-6! sm:pt-8!">
        <section aria-labelledby="evidence-heading">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h2 id="evidence-heading" className="text-xl font-semibold tracking-tight">
              Evidence examples
            </h2>
            <p className="text-sm text-muted">Synthetic examples</p>
          </div>
          <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-3 md:gap-3" data-testid="evidence-examples">
            {control.evidence_examples.map((e) => (
              <li key={e} className="rounded-lg border border-line bg-surface px-3 py-2.5 text-sm">
                {e}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="mappings-heading">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id="mappings-heading" className="text-xl font-semibold tracking-tight">
              Which frameworks ask for this
            </h2>
            {mappings.length > 0 ? (
              <div className="flex flex-wrap items-center gap-3">
                <ExpandAll target={ROWS_ID} scope="rows" />
                <PageHelp guideHref="/guide/#read-controls" guideLabel="reading a control">
            <ul>
              <li>Each framework row shows its strongest coverage level and the requirements behind it.</li>
              <li>Select a row for each mapping&rsquo;s summary, rationale, type, and confidence.</li>
              <li>The risk tiers and lifecycle stages above say where the control normally applies.</li>
            </ul>
          </PageHelp>
              </div>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted" data-testid="mapping-summary">
            {mappings.length === 0
              ? "No framework requirement maps to this control yet."
              : `${plural(mappings.length, "mapping")} from ${plural(groups.length, "framework")}. `}
            {mappings.length > 0 ? (
              <Link href="/guide/#labels" className="link">
                What the labels mean
              </Link>
            ) : null}
          </p>

          <div className="mt-3">
            <ControlMappings
              listId={ROWS_ID}
              groups={groups.map(({ framework: f, mappings: list }) => ({
                framework: { id: f.id, name: f.name, short_name: f.short_name, status: f.status },
                mappings: list.map((m) => {
                  const r = requirement.get(m.requirement_id);
                  return {
                    ...m,
                    requirement: r ? { ref: r.ref, title: r.title, summary: r.summary, verification: r.verification } : undefined,
                  };
                }),
              }))}
            />
          </div>

          {notMapped.length > 0 && mappings.length > 0 ? (
            <p className="mt-3 text-sm text-muted" data-testid="not-mapped-from">
              No mapping from: {notMapped.map((f) => f.short_name).join(", ")}.
            </p>
          ) : null}
        </section>

        {risks.length > 0 ? (
          <section aria-labelledby="risks-heading" data-testid="control-risks">
            <h2 id="risks-heading" className="text-xl font-semibold tracking-tight">
              Risks mitigated
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {risks.map(({ taxonomy, risk }) => (
                <li key={`${taxonomy.id}|${risk.id}`} data-testid="control-risk">
                  <Link href={`/risks/#${anchorId("risk", risk.id)}`} className={linkChipClass}>
                    <span className="font-mono text-xs text-muted">{risk.id}</span>
                    <span className="text-accent underline underline-offset-[0.18em]">{risk.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <nav aria-label="Adjacent controls" className="grid border-t border-line pt-5 grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          {previous ? (
            <Link href={`/controls/${previous.id}/`} className="group rounded-lg border border-line p-4 hover:bg-surface">
              <span className="block text-muted">
                <span aria-hidden="true">← </span>Previous control
              </span>
              <span className="sr-only">: </span>
              <span className="mt-1 block font-medium text-accent underline underline-offset-[0.18em]">
                {previous.id} {previous.title}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/controls/${next.id}/`} className="group rounded-lg border border-line p-4 text-right hover:bg-surface">
              <span className="block text-muted">
                Next control<span aria-hidden="true"> →</span>
              </span>
              <span className="sr-only">: </span>
              <span className="mt-1 block font-medium text-accent underline underline-offset-[0.18em]">
                {next.id} {next.title}
              </span>
            </Link>
          ) : null}
        </nav>
      </PageBody>
    </>
  );
}
