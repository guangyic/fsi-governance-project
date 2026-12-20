import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CoverageBadge, GapBadge, RelationshipBadge } from "@/components/Badges";
import { Disclosure, JumpNav, PageBody, PageHeader, buttonClass, cardClass } from "@/components/ui";
import { anchorId, fsiLensFrameworks } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import type { Relationship } from "@/lib/types";

export const metadata: Metadata = {
  title: "Guide",
  description:
    "How to use the crosswalk: six common tasks with step-by-step help, how to read each tool, the labels on a mapping, and a glossary.",
};

const CONTENTS = [
  ["example", "How a mapping works"],
  ["start", "Pick a task"],
  ["reading", "Reading each tool"],
  ["labels", "Labels on a mapping"],
  ["glossary", "Glossary"],
  ["limits", "Before you rely on it"],
] as const;

/** How to say a relationship aloud: "the requirement is ... the control". */
const READ_AS: Record<Relationship, string> = {
  equivalent: "equivalent to",
  broader: "broader than",
  narrower: "narrower than",
  partial: "a partial match for",
  related: "related to",
};

/** "a", "a and b", or "a, b, and c". */
function listOf(items: string[]): string {
  if (items.length <= 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function Section({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-14 first:mt-0" data-testid="guide-section">
      <h2 id={id} className="text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      {intro ? <div className="mt-2 max-w-3xl text-muted">{intro}</div> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** A link into one of the tools, marked so that the end-to-end tests can follow every one of them. */
function ToolLink({ href, children, primary = false }: { href: string; children: ReactNode; primary?: boolean }) {
  return (
    <Link
      href={href}
      data-testid="guide-deep-link"
      className={
        primary
          ? "inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-accent px-3.5 py-2 text-sm font-semibold text-accent-ink hover:opacity-90"
          : buttonClass
      }
    >
      {children}
      <span aria-hidden="true">→</span>
    </Link>
  );
}

/** One task: the question, the button that opens the tool, and the steps behind "Show steps". */
function Task({
  id,
  question,
  steps,
  links,
}: {
  id: string;
  question: string;
  steps: ReactNode[];
  links: { href: string; label: string }[];
}) {
  return (
    <li className={`${cardClass} flex flex-col gap-3`} data-testid="guide-task" id={id}>
      <h3 className="text-base font-semibold leading-snug">{question}</h3>
      <div className="flex flex-wrap gap-2">
        {links.map((l, i) => (
          <ToolLink key={l.href} href={l.href} primary={i === 0}>
            {l.label}
          </ToolLink>
        ))}
      </div>
      <Disclosure title="Show steps" variant="plain" className="-mb-2 mt-auto border-b-0" testId="guide-task-steps">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          {steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </Disclosure>
    </li>
  );
}

/** One tool's reading notes, collapsed. The id is the target of that tool's help panel. */
function Reading({ id, title, more, children }: { id: string; title: string; more?: { href: string; label: string }; children: ReactNode }) {
  return (
    <Disclosure id={id} title={title} level={3} variant="plain" testId="guide-reading">
      <div className="prose-block max-w-3xl text-[15px] leading-relaxed">
        {children}
        {more ? (
          <p>
            <Link href={more.href} className="link">
              {more.label}
            </Link>
          </p>
        ) : null}
      </div>
    </Disclosure>
  );
}

function Term({ id, term, children, more }: { id: string; term: string; children: ReactNode; more?: { href: string; label: string } }) {
  return (
    <div id={`term-${id}`} className="break-inside-avoid border-b border-line py-3" data-testid="glossary-term">
      <dt className="font-semibold">{term}</dt>
      <dd className="mt-0.5 max-w-3xl text-[15px] leading-relaxed">
        {children}
        {more ? (
          <>
            {" "}
            <Link href={more.href} className="link whitespace-nowrap text-sm">
              {more.label}
            </Link>
          </>
        ) : null}
      </dd>
    </div>
  );
}

export default function GuidePage() {
  const cw = getCrosswalk();
  const lens = fsiLensFrameworks(cw.frameworks);
  const lensNames = lens.map((f) => f.short_name);
  const lensFromMas = lens.filter((f) => f.publisher.includes("Monetary Authority of Singapore")).length;
  const fwById = new Map(cw.frameworks.map((f) => [f.id, f]));

  // Worked examples prefer well-known frameworks and controls, and fall back to whatever the dataset has,
  // so that every link on this page always resolves.
  const baseline = fwById.get("mas-airg") ?? cw.frameworks[0];
  const target = fwById.get("eu-ai-act") ?? cw.frameworks.find((f) => f.id !== baseline?.id);
  const readFramework = fwById.get("mas-airg") ?? cw.frameworks[0];
  const control = cw.controls.find((c) => c.id === "CC-INV-01") ?? cw.controls[0];
  const taxonomy = cw.risk_taxonomies[0];
  const hasTopRisks = cw.risk_taxonomies.some((t) => t.risks.some((r) => r.abs_top_risk));
  const example =
    cw.mappings.find((m) => m.requirement_id === "eu-ai-act:art-14" && m.control_id === "CC-HUM-01") ??
    cw.mappings.find((m) => m.relationship !== "related") ??
    cw.mappings[0];
  const exampleRequirement = example ? cw.requirements.find((r) => r.id === example.requirement_id) : undefined;
  const exampleControl = example ? cw.controls.find((c) => c.id === example.control_id) : undefined;
  const exampleFramework = example ? fwById.get(example.framework_id) : undefined;

  const gapHref = baseline && target ? `/gap/?baseline=${baseline.id}&target=${target.id}` : "/gap/";
  const stages = cw.lifecycle_stages;

  return (
    <>
      <PageHeader title="Guide" intro="Start from a task, learn to read each tool, or look up a label or term." />

      <PageBody className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        {/* Sticky under the site header: a scrolling row of chips on small screens, a side rail from lg up. */}
        <div data-sticky-subnav="" className="sticky top-[57px] z-30 md:top-[65px] -mx-4 -mt-3 border-b border-line bg-page/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:top-24 lg:mx-0 lg:mt-0 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <JumpNav
            label="On this page"
            heading="On this page"
            items={CONTENTS.map(([id, label]) => ({ key: id, href: `#${id}`, label }))}
          />
        </div>

        <div className="min-w-0">
          {/* ------------------------------------------------------------ Example */}
          <Section
            id="example"
            title="How a mapping works"
            intro="The crosswalk never compares two frameworks directly. It maps each requirement to a control, then compares frameworks through the control library."
          >
            {example && exampleRequirement && exampleControl && exampleFramework ? (
              <figure className={`${cardClass} max-w-3xl bg-surface`} data-testid="guide-example-mapping">
                <figcaption className="text-sm font-semibold">One real mapping from the dataset</figcaption>
                <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                  <div className="rounded-md border border-line bg-page p-3">
                    <p className="text-xs font-medium text-muted">Requirement in {exampleFramework.short_name}</p>
                    <p className="mt-0.5 font-medium">
                      <span className="font-mono text-sm">{exampleRequirement.ref}</span> {exampleRequirement.title}
                    </p>
                  </div>
                  <div className="flex flex-col items-center gap-1 text-center">
                    <span className="text-xs text-muted">is</span>
                    <RelationshipBadge relationship={example.relationship} />
                    <span aria-hidden="true" className="text-muted">
                      <span className="sm:hidden">↓</span>
                      <span className="hidden sm:inline">→</span>
                    </span>
                  </div>
                  <div className="rounded-md border border-line bg-page p-3">
                    <p className="text-xs font-medium text-muted">Control</p>
                    <p className="mt-0.5 font-medium">
                      <span className="font-mono text-sm">{exampleControl.id}</span> {exampleControl.title}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm">
                  Read it as: the requirement is <strong>{READ_AS[example.relationship]}</strong> the control.{" "}
                  <span className="font-medium">Rationale:</span> {example.rationale}
                </p>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-muted" data-testid="guide-example-labels">
                  <li>Type: {example.relationship}</li>
                  <li>Confidence: {example.confidence}</li>
                  <li>Origin: {example.mapping_origin}</li>
                  <li>Review: {example.review_status === "unreviewed" ? "none yet" : example.review_status}</li>
                </ul>
                <p className="mt-3 text-sm">
                  <Link href={`/controls/${exampleControl.id}/#${anchorId("fw", exampleFramework.id)}`} className="link">
                    See this mapping on the control page
                  </Link>
                </p>
              </figure>
            ) : null}
          </Section>

          {/* ------------------------------------------------------------ Tasks */}
          <Section id="start" title="Pick a task">
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {baseline && target ? (
                <Task
                  id="task-gap"
                  question={`I already follow ${baseline.short_name}. What more would ${target.short_name} ask of me?`}
                  links={[{ href: gapHref, label: `Compare ${baseline.short_name} with ${target.short_name}` }]}
                  steps={[
                    <>
                      The comparison opens with {baseline.short_name} as the framework you follow and {target.short_name}{" "}
                      as the one you want to check.
                    </>,
                    <>
                      Read the 4 counts: <GapBadge status="gap" />, <GapBadge status="partly-covered" />,{" "}
                      <GapBadge status="covered" />, and <GapBadge status="not-assessed" />.
                    </>,
                    <>Below them, read the controls that {target.short_name} calls for and {baseline.short_name} does not cover.</>,
                    <>Select a requirement to see each control behind its result and the rationale for each mapping.</>,
                  ]}
                />
              ) : null}

              <Task
                id="task-agreement"
                question="Which controls do most frameworks agree on?"
                links={[{ href: "/matrix/?sort=most-agreed", label: "Sort the matrix by agreement" }]}
                steps={[
                  <>The matrix lists controls down the side and frameworks across the top.</>,
                  <>
                    The Frameworks column counts how many frameworks cover each control at <CoverageBadge level="full" />{" "}
                    or <CoverageBadge level="partial" />.
                  </>,
                  <>Choose &ldquo;Most agreed first&rdquo; to put the widest agreement at the top.</>,
                  <>Turn on &ldquo;Singapore core 5&rdquo; to count only the core frameworks.</>,
                ]}
              />

              {control ? (
                <Task
                  id="task-evidence"
                  question="I need evidence examples for a control."
                  links={[{ href: `/controls/${control.id}/`, label: `Open ${control.id}` }]}
                  steps={[
                    <>Search the control library by keyword or ID, for example &ldquo;inventory&rdquo;.</>,
                    <>Select the control. Its synthetic evidence examples sit under its statement.</>,
                    <>Below them, read what each framework asks on the same topic, with the rationale and source.</>,
                  ]}
                />
              ) : null}

              {readFramework ? (
                <Task
                  id="task-framework"
                  question="I want to read one framework, requirement by requirement."
                  links={[{ href: `/frameworks/${readFramework.id}/`, label: `Open ${readFramework.short_name}` }]}
                  steps={[
                    <>Choose a framework from the frameworks list.</>,
                    <>Search its requirements, or open one of its sections.</>,
                    <>Select a requirement to see its summary, its controls, and the rationale for each mapping.</>,
                  ]}
                />
              ) : null}

              {taxonomy ? (
                <Task
                  id="task-risks"
                  question="Which controls address a particular AI risk?"
                  links={[hasTopRisks ? { href: "/risks/?top=1", label: "See the top risks" } : { href: "/risks/", label: "See the AI risks" }]}
                  steps={[
                    <>
                      Open AI risks and choose a dimension
                      {taxonomy.dimensions.length > 0 ? `, such as ${taxonomy.dimensions[0].name}` : ""}.
                    </>,
                    ...(hasTopRisks ? [<>Tick &ldquo;ABS top risks only&rdquo; to narrow the list.</>] : []),
                    <>Select a risk to see why each control mitigates it.</>,
                  ]}
                />
              ) : null}

              <Task
                id="task-data"
                question="I want the data in BigQuery or Google Sheets."
                links={[
                  { href: "/downloads/", label: "Open the data page" },
                  { href: "/downloads/#bigquery", label: "Load into BigQuery" },
                ]}
                steps={[
                  <>
                    Start with <span className="font-mono text-[13px]">mappings.csv</span>: one row per mapping, with the
                    framework and control names on each row.
                  </>,
                  <>Open &ldquo;Data dictionary&rdquo; for every column, its type, and its allowed values.</>,
                  <>Open &ldquo;Load into BigQuery&rdquo; for the bq commands and a starter query.</>,
                ]}
              />
            </ul>
          </Section>

          {/* ------------------------------------------------------------ Reading notes */}
          <Section id="reading" title="Reading each tool">
            <div className="max-w-3xl border-t border-line">
              <Reading id="read-matrix" title="Compare frameworks" more={{ href: "/methodology/#coverage", label: "How coverage is computed" }}>
                <p>
                  Each row is a control and each column a framework. A cell shows the framework&rsquo;s strongest mapping:
                  Full, Partial, Related only, or blank. Select a cell to open the control page at that framework&rsquo;s row.
                </p>
                <p>
                  The &ldquo;Frameworks&rdquo; column counts the frameworks shown that cover the control. Choose &ldquo;Most
                  agreed first&rdquo; or &ldquo;Least covered first&rdquo; to sort by it. &ldquo;Filters&rdquo; holds the
                  grid or list layout and the lifecycle stages. Filters change the percentages.
                </p>
              </Reading>
              <Reading id="read-gap" title="Compare two frameworks" more={{ href: "/methodology/#gap-analysis", label: "How the gap analysis is computed" }}>
                <p>
                  Choose a framework under &ldquo;You already follow&rdquo; and one under &ldquo;You want to check&rdquo;,
                  or start from an example. 4 counts sort the second framework&rsquo;s requirements: Gap, Partly covered,
                  Covered, and Not assessed.
                </p>
                <p>
                  2 lists name the controls the second framework calls for that the first does not cover, or covers only
                  in part. Select a requirement to see each control and its rationale. Covered means the controls
                  overlap, not that you comply.
                </p>
              </Reading>
              <Reading id="read-frameworks" title="Frameworks" more={{ href: "/methodology/#verification", label: "Verification levels" }}>
                <p>
                  A framework&rsquo;s page groups its requirements by the framework&rsquo;s own sections. Each row shows
                  the reference, title, and mapped controls. Use the search box to find a requirement or control. When
                  nothing matches exactly, it finds related terms, such as an acronym&rsquo;s expansion, then close
                  spellings. The search in the site header works the same way across controls, requirements, frameworks,
                  and risks.
                </p>
                <p>
                  Select a row for the summary, the source, and each mapping&rsquo;s labels and rationale. &ldquo;Expand
                  all&rdquo; opens every section and row. A search match inside a closed row shows &ldquo;Match in
                  details&rdquo;. Tick &ldquo;Show links to other frameworks&rdquo;, where offered, to
                  add them to each row.
                </p>
              </Reading>
              <Reading id="read-controls" title="Control library">
                <p>
                  The control library lists every control by domain, with how many of the {cw.frameworks.length} frameworks
                  cover it. Search by keyword or ID, choose a sort order, or set a lifecycle stage under
                  &ldquo;Filters&rdquo;.
                </p>
                <p>
                  A control&rsquo;s page shows its statement, synthetic evidence examples, risk tiers, and lifecycle
                  stages. Each framework row below shows its strongest coverage level. Select a row, or &ldquo;Expand
                  all&rdquo;, for the requirements and rationales.
                </p>
              </Reading>
              <Reading id="read-risks" title="AI risks" more={{ href: "/methodology/#risk-taxonomy", label: "About the risk taxonomy" }}>
                <p>
                  AI risks lists the risks of the {taxonomy?.name ?? "risk taxonomy"} by dimension. Each row shows the risk,
                  any ABS top risk tag, its controls, and a short definition.
                </p>
                <p>
                  Choose a dimension, tick &ldquo;ABS top risks only&rdquo;, or set a stage under &ldquo;Filters&rdquo;.
                  Select a risk for its full definition and &ldquo;Why these controls&rdquo;. These mappings do not count
                  towards the coverage or gap figures.
                </p>
              </Reading>
            </div>
          </Section>

          {/* ------------------------------------------------------------ Labels */}
          <Section
            id="labels"
            title="Labels on a mapping"
            intro="Every mapping carries these labels, in this order. Lists show a label only when it flags an exception, such as low confidence."
          >
            <div className="relative max-w-3xl overflow-x-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Labels on a mapping">
              <table className="w-full min-w-[30rem] text-left text-sm" data-testid="labels-table">
                <caption className="sr-only">The labels a mapping carries, with the question each answers and the values it takes</caption>
                <thead className="bg-surface">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Label
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Question it answers
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Values
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(
                    [
                      ["relationship", "Relationship type", "How much of the control does the requirement ask for?", "equivalent, broader, narrower, partial, related"],
                      ["confidence", "Confidence", "How firm is the basis for the mapping?", "high, medium, low"],
                      ["origin", "Origin", "Who made the mapping?", "official, analyst"],
                      ["verification", "Verification", "How did the project check the requirement itself?", "primary source, secondary only, not verified"],
                      ["review", "Review", "Did a reviewer agree with the mapping?", "agreed, disputed, none yet"],
                    ] as const
                  ).map(([id, label, question, values]) => (
                    <tr key={id}>
                      <th scope="row" className="px-3 py-2.5 align-top font-semibold">
                        <a href={`#term-${id}`} className="link">
                          {label}
                        </a>
                      </th>
                      <td className="px-3 py-2.5 align-top">{question}</td>
                      <td className="px-3 py-2.5 align-top text-muted">{values}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm">
              <Link href="/methodology/#relationships" className="link">
                Full definitions and tests
              </Link>
            </p>
          </Section>

          {/* ------------------------------------------------------------ Glossary */}
          <Section id="glossary" title="Glossary">
            <dl className="border-t border-line xl:columns-2 xl:gap-x-10" data-testid="glossary">
              {hasTopRisks ? (
                <Term id="abs-top-risk" term="ABS top risk">
                  A tag in the {taxonomy?.name ?? "risk taxonomy"} for risks that the Association of Banks in Singapore
                  (ABS) names as top risks.
                </Term>
              ) : null}
              <Term id="baseline-target" term="Baseline and target" more={{ href: "/methodology/#gap-analysis", label: "Gap analysis rules" }}>
                The two frameworks in a gap analysis: the baseline is the one you already follow, and the target is the
                one you want to check.
              </Term>
              <Term id="canonical-control" term="Canonical control">
                One entry in the project&rsquo;s control library of {cw.controls.length} controls in {cw.domains.length}{" "}
                domains, with a stable ID such as {control?.id ?? "CC-INV-01"}.
              </Term>
              <Term id="confidence" term="Confidence">
                How firm a mapping&rsquo;s basis is: high (explicit text in a checked primary source), medium
                (interpretation or commentary), or low (inference, or an unverified requirement).
              </Term>
              <Term id="coverage" term="Coverage" more={{ href: "/methodology/#coverage", label: "How coverage is computed" }}>
                How strongly a framework calls for a control, judged by its strongest mapping: Full (equivalent or
                broader), Partial (partial or narrower), or Related only. A framework&rsquo;s coverage percentage is the
                share of controls it covers at Full or Partial.
              </Term>
              <Term id="crosswalk" term="Crosswalk">
                A side-by-side comparison of frameworks. This one compares {cw.frameworks.length} frameworks through one
                control library, so you can read any two against each other.
              </Term>
              <Term id="domain" term="Domain">
                One of the {cw.domains.length} groups of the control library
                {cw.domains.length > 0 ? `: ${cw.domains.map((d) => d.name).join("; ")}` : ""}.
              </Term>
              <Term id="evidence" term="Evidence example">
                A synthetic artefact that would show a control in place, such as an inventory export or an attestation
                record.
              </Term>
              <Term id="framework" term="Framework">
                A published set of AI governance expectations, such as a regulation, supervisory guidance, a standard, or a
                voluntary framework.
              </Term>
              <Term id="lifecycle-stage" term="Lifecycle stage">
                {stages.length > 0
                  ? `One of the ${stages.length} stages of an AI use case in Project MindForge: ${stages.map((s) => s.name.toLowerCase()).join("; ")}.`
                  : "A stage of the AI use case lifecycle."}{" "}
                The project, not the source, tags controls with stages.
              </Term>
              <Term id="link" term="Link between frameworks">
                A cross-reference from a requirement of one framework to a section or requirement of another, such as one a
                framework publishes itself.
              </Term>
              <Term id="mapping" term="Mapping">
                The connection from one requirement to one canonical control. It records a relationship type, confidence,
                origin, review status, rationale, and source.
              </Term>
              <Term id="origin" term="Origin">
                Who made a mapping: official (the framework&rsquo;s own authors published it) or analyst (the
                project&rsquo;s own judgement, the default).
              </Term>
              <Term id="relationship" term="Relationship type" more={{ href: "/methodology/#relationships", label: "Tests for each type" }}>
                How much of the control the requirement asks for, read as &ldquo;the requirement is &hellip; the
                control&rdquo;:
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  <li>
                    <strong>Equivalent</strong>: the same scope and intent.
                  </li>
                  <li>
                    <strong>Broader</strong>: covers the whole control and more.
                  </li>
                  <li>
                    <strong>Narrower</strong>: covers only part of the control, or one case of it.
                  </li>
                  <li>
                    <strong>Partial</strong>: overlaps the control, and each has something the other lacks.
                  </li>
                  <li>
                    <strong>Related</strong>: the same topic, but no call for the control, so it never counts as coverage.
                  </li>
                </ul>
              </Term>
              <Term id="requirement" term="Requirement">
                One citable item of a framework, such as a principle, paragraph, article, or clause, summarised in the
                project&rsquo;s own words.
              </Term>
              <Term id="review" term="Review status">
                Whether a reviewer, a separate AI agent that did not draft the mapping, agreed with its type and confidence:
                agreed, disputed, or none yet.
              </Term>
              <Term id="risk-taxonomy" term="Risk taxonomy">
                A framework&rsquo;s own list of AI risks, grouped by its own dimensions, with the controls that mitigate
                each risk.
              </Term>
              <Term id="risk-tier" term="Risk tier">
                An illustrative low, medium, and high scale for AI use cases, not a regulatory classification. Each control
                lists the tiers where it is normally expected.
              </Term>
              {lens.length > 0 ? (
                <Term id="fsi-lens" term="Singapore core 5">
                  A preset that limits the tools to {lens.length} core frameworks for Singapore financial institutions
                  {lensFromMas > 0 ? `, ${lensFromMas} of them from the Monetary Authority of Singapore (MAS) or a consortium it leads` : ""}
                  : {listOf(lensNames)}.
                </Term>
              ) : null}
              <Term id="verification" term="Verification">
                How the project checked a requirement: against the primary source, against a secondary source only, or not
                at all. Only a primary check allows high confidence.
              </Term>
              <Term id="weighted-coverage" term="Weighted coverage">
                The coverage percentage with each partial mapping counted as half a control. It is never higher than
                coverage.
              </Term>
            </dl>
          </Section>

          {/* ------------------------------------------------------------ Limits */}
          <p
            id="limits"
            className="mt-12 max-w-3xl rounded-lg border-l-4 border-accent bg-surface p-4"
            data-testid="guide-limits"
          >
            AI agents drafted, reviewed, and adjudicated the mappings, and no human has yet checked each one. Before you
            rely on them, read the{" "}
            <Link href="/methodology/#limitations" className="link">
              known limitations
            </Link>
            .
          </p>
        </div>
      </PageBody>
    </>
  );
}
