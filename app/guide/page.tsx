import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ConfidenceBadge,
  CoverageBadge,
  GapBadge,
  OriginBadge,
  RelationshipBadge,
  ReviewBadge,
  TopRiskBadge,
  VerificationBadge,
} from "@/components/Badges";
import { JumpNav, PageBody, PageHeader, buttonClass, cardClass } from "@/components/ui";
import { anchorId, formatDate, fsiLensFrameworks, plural } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import type { Relationship } from "@/lib/types";

export const metadata: Metadata = {
  title: "How to use",
  description:
    "A plain-language guide to the crosswalk: what the pieces are, where to start for common tasks, how to read each tool, and what the terms mean.",
};

const CONTENTS = [
  ["orientation", "The crosswalk in 60 seconds"],
  ["start", "Start here: pick a task"],
  ["read-matrix", "Reading the matrix"],
  ["read-gap", "Reading the gap analysis"],
  ["read-frameworks", "Reading a framework"],
  ["read-controls", "Reading a control"],
  ["read-risks", "Reading the risk taxonomy"],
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
    <section aria-labelledby={id} className="mt-16 first:mt-0" data-testid="guide-section">
      <h2 id={id} className="scroll-mt-16 lg:scroll-mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
        {title}
      </h2>
      {intro ? <div className="mt-2 max-w-3xl text-muted">{intro}</div> : null}
      <div className="mt-5">{children}</div>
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

function Task({
  id,
  question,
  steps,
  links,
  note,
}: {
  id: string;
  question: string;
  steps: ReactNode[];
  links: { href: string; label: string }[];
  note?: ReactNode;
}) {
  return (
    <li className={`${cardClass} flex scroll-mt-16 flex-col lg:scroll-mt-4`} data-testid="guide-task" id={id}>
      <h3 className="text-lg font-semibold leading-snug">{question}</h3>
      <ol className="mt-3 flex-1 space-y-2 text-sm">
        {steps.map((s, i) => (
          <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-1">
            <span
              aria-hidden="true"
              className="mt-px inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold tabular-nums text-accent-soft-ink"
            >
              {i + 1}
            </span>
            <span>
              <span className="sr-only">Step {i + 1}: </span>
              {s}
            </span>
          </li>
        ))}
      </ol>
      {note ? <p className="mt-3 text-sm text-muted">{note}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {links.map((l, i) => (
          <ToolLink key={l.href} href={l.href} primary={i === 0}>
            {l.label}
          </ToolLink>
        ))}
      </div>
    </li>
  );
}

/** One tool's reading notes: what is on screen, and what each part means. */
function Reading({ items }: { items: { label: ReactNode; text: ReactNode }[] }) {
  return (
    <dl className="max-w-3xl divide-y divide-line border-y border-line">
      {items.map((item, i) => (
        <div key={i} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
          <dt className="font-semibold">{item.label}</dt>
          <dd className="text-[15px] leading-relaxed">{item.text}</dd>
        </div>
      ))}
    </dl>
  );
}

function More({ href, children }: { href: string; children: ReactNode }) {
  return (
    <p className="mt-4 text-sm">
      <Link href={href} className="link">
        {children}
      </Link>
    </p>
  );
}

function Term({ id, term, children, more }: { id: string; term: string; children: ReactNode; more?: { href: string; label: string } }) {
  return (
    <div id={`term-${id}`} className="scroll-mt-16 lg:scroll-mt-4 py-4" data-testid="glossary-term">
      <dt className="font-semibold">{term}</dt>
      <dd className="mt-1 max-w-3xl text-[15px] leading-relaxed">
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
  const fwById = new Map(cw.frameworks.map((f) => [f.id, f]));

  // Worked examples prefer well-known frameworks and controls, and fall back to whatever the dataset has,
  // so that every link on this page always resolves.
  const baseline = fwById.get("mas-airg") ?? cw.frameworks[0];
  const target = fwById.get("eu-ai-act") ?? cw.frameworks.find((f) => f.id !== baseline?.id);
  const readFramework = fwById.get("mas-airg") ?? cw.frameworks[0];
  const domain = cw.domains.find((d) => d.id === "oversight") ?? cw.domains[0];
  const control = cw.controls.find((c) => c.id === "CC-INV-01") ?? cw.controls[0];
  const stage = cw.lifecycle_stages.find((s) => s.id === "deployment") ?? cw.lifecycle_stages[0];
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
  const lensMatrixHref = lens.length > 0 ? "/matrix/?lens=fsi" : "/matrix/";

  const pieces = [
    {
      count: cw.frameworks.length,
      noun: "framework",
      text: "Regulations, supervisory guidance, standards, and voluntary frameworks on AI governance.",
    },
    {
      count: cw.requirements.length,
      noun: "requirement",
      text: "Each framework broken into the items a practitioner would cite: a principle, a paragraph, an article, or a clause.",
    },
    {
      count: cw.mappings.length,
      noun: "mapping",
      text: "Each one links a requirement to a control and says how closely they match, how firm the basis is, and where it came from.",
    },
    {
      count: cw.controls.length,
      noun: "canonical control",
      text: `One shared library in ${plural(cw.domains.length, "domain")}. Every framework is compared through it.`,
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Guide"
        title="How to use the crosswalk"
        intro="What the pieces are, where to start for the questions people most often bring, how to read each tool, and what the terms mean. Everything you need is on this site."
      />

      <PageBody className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        {/* Sticky under the site header: a scrolling row of chips on small screens, a side rail from lg up. */}
        <div className="sticky top-[57px] z-30 -mx-4 -mt-3 border-b border-line bg-page/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:top-24 lg:mx-0 lg:mt-0 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <JumpNav
            label="On this page"
            heading="On this page"
            items={CONTENTS.map(([id, label]) => ({ key: id, href: `#${id}`, label }))}
          />
        </div>

        <div className="min-w-0">
          {/* ------------------------------------------------------------ Orientation */}
          <Section
            id="orientation"
            title="The crosswalk in 60 seconds"
            intro={
              <>
                A <strong className="text-ink">crosswalk</strong> lines up different rulebooks so you can see where they ask
                for the same thing. This one does not compare frameworks with each other directly. It maps every framework
                to one shared list of controls, and compares them through that list.
              </>
            }
          >
            <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="guide-model">
              {pieces.map((p, i) => (
                <li key={p.noun} className="relative rounded-lg border border-line bg-surface p-4">
                  <p className="text-sm font-medium text-muted">
                    <span className="sr-only">Part {i + 1}: </span>
                    {p.noun.charAt(0).toUpperCase() + p.noun.slice(1)}s
                  </p>
                  <p className="mt-0.5 text-3xl font-semibold tabular-nums">{p.count.toLocaleString("en-GB")}</p>
                  <p className="mt-2 text-sm">{p.text}</p>
                  {i < pieces.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-3 left-1/2 z-10 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border border-line bg-page text-sm text-muted sm:hidden xl:-right-3 xl:bottom-auto xl:left-auto xl:top-1/2 xl:flex xl:translate-x-0 xl:-translate-y-1/2"
                    >
                      <span className="xl:hidden">↓</span>
                      <span className="hidden xl:inline">→</span>
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>

            <div className="prose-block mt-6 max-w-3xl">
              <p>
                <strong>Frameworks have requirements. Requirements map to canonical controls.</strong> Each mapping carries
                a <a href="#term-relationship" className="link">relationship type</a> (how much of the control the
                requirement asks for), a <a href="#term-confidence" className="link">confidence</a> level, and an{" "}
                <a href="#term-origin" className="link">origin</a> (published by the framework itself, or this project's
                judgement). Everything else on the site is built from these mappings.
              </p>
            </div>

            {example && exampleRequirement && exampleControl && exampleFramework ? (
              <figure className={`${cardClass} mt-6 max-w-3xl bg-surface`} data-testid="guide-example-mapping">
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
                    <p className="text-xs font-medium text-muted">Canonical control</p>
                    <p className="mt-0.5 font-medium">
                      <span className="font-mono text-sm">{exampleControl.id}</span> {exampleControl.title}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm">
                  Read it as: the requirement is <strong>{READ_AS[example.relationship]}</strong> the control.{" "}
                  <span className="font-medium">Rationale:</span> {example.rationale}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <OriginBadge origin={example.mapping_origin} />
                  <ConfidenceBadge confidence={example.confidence} />
                  {example.review_status ? <ReviewBadge status={example.review_status} /> : null}
                </div>
                <p className="mt-3 text-sm">
                  <Link href={`/controls/${exampleControl.id}/#${anchorId("fw", exampleFramework.id)}`} className="link">
                    See this mapping on the control page
                  </Link>
                </p>
              </figure>
            ) : null}

            <div className="prose-block mt-6 max-w-3xl">
              <p>Two figures are computed from the mappings, and most of the tools show one or the other.</p>
              <ul className="list-disc space-y-1.5 pl-6">
                <li>
                  <strong>Coverage</strong> asks, for one framework: which canonical controls does it call for, in full or
                  in part? The <Link href="/matrix/" className="link">matrix</Link> shows it for every framework at once.
                </li>
                <li>
                  <strong>Gap analysis</strong> asks, for two frameworks: if you already meet the first, which requirements
                  of the second are not covered? The <Link href="/gap/" className="link">gap analysis</Link> answers it
                  requirement by requirement.
                </li>
              </ul>
              <p>
                Both are indicative. They show where frameworks overlap on paper, not whether a firm complies with any of
                them.
              </p>
            </div>
          </Section>

          {/* ------------------------------------------------------------ Tasks */}
          <Section
            id="start"
            title="Start here: pick a task"
            intro="Each walkthrough takes a few minutes. The buttons open the tool with the right choices already made."
          >
            <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {baseline && target ? (
                <Task
                  id="task-gap"
                  question={`I already follow ${baseline.short_name}. What more would ${target.short_name} ask of me?`}
                  steps={[
                    <>
                      Open the gap analysis with <strong>{baseline.short_name}</strong> as the baseline (what you already
                      meet) and <strong>{target.short_name}</strong> as the target (what you want to meet).
                    </>,
                    <>
                      Read the four counts: <GapBadge status="gap" />, <GapBadge status="partly-covered" />,{" "}
                      <GapBadge status="covered" />, and <GapBadge status="not-assessed" />.
                    </>,
                    <>
                      Work down the list. Each card is a {target.short_name} requirement, with the canonical controls involved, how the
                      requirement relates to each one, and how strongly {baseline.short_name} covers it.
                    </>,
                    <>Select a requirement to read it in full, or a control to see what every framework says about it.</>,
                  ]}
                  note={
                    <>
                      Expect most results to be partly covered: a requirement counts as covered only when it asks for no
                      more than controls the baseline covers in full. Press Swap to ask the question the other way round.
                    </>
                  }
                  links={[{ href: gapHref, label: `Compare ${baseline.short_name} with ${target.short_name}` }]}
                />
              ) : null}

              <Task
                id="task-agreement"
                question="Which controls do most frameworks agree on?"
                steps={[
                  <>
                    Open the coverage matrix. Each row is a canonical control and each column is a framework.
                  </>,
                  <>
                    Scan along a row. The more cells that read <CoverageBadge level="full" /> or{" "}
                    <CoverageBadge level="partial" />, the more frameworks call for that control. A blank cell means no
                    mapping.
                  </>,
                  <>
                    Narrow the view with the Domain filter, or turn on{" "}
                    <a href="#term-fsi-lens" className="link">Singapore core 5</a> to keep only the core frameworks for
                    financial institutions in Singapore.
                  </>,
                  <>
                    For a count per control, use the control library: each control says how many frameworks map to it, and
                    each control page lists the frameworks that do not.
                  </>,
                ]}
                links={[
                  { href: lensMatrixHref, label: lens.length > 0 ? "Open the matrix with Singapore core 5 on" : "Open the matrix" },
                  ...(domain ? [{ href: `/matrix/?domain=${domain.id}`, label: `${domain.name} only` }] : []),
                ]}
              />

              {control ? (
                <Task
                  id="task-evidence"
                  question="I need evidence examples for a control."
                  steps={[
                    <>Open the control library and search by keyword or identifier, for example &ldquo;inventory&rdquo;.</>,
                    <>
                      Select the control. Evidence examples are in the side panel on a wide screen, and near the top on a
                      phone.
                    </>,
                    <>
                      Beside them, check the <a href="#term-risk-tier" className="link">risk tiers</a> at which the control is
                      normally expected and the <a href="#term-lifecycle-stage" className="link">lifecycle stages</a> at which it
                      operates.
                    </>,
                    <>Below, read what each framework asks on the same topic, with a rationale and a link to the source.</>,
                  ]}
                  note="The evidence examples are synthetic and illustrative. They do not describe any real organisation."
                  links={[
                    { href: `/controls/${control.id}/`, label: `Open ${control.id} ${control.title}` },
                    { href: "/controls/", label: "Browse all controls" },
                  ]}
                />
              ) : null}

              {readFramework ? (
                <Task
                  id="task-framework"
                  question="I want to read one framework, requirement by requirement."
                  steps={[
                    <>Open the frameworks list and pick a framework.</>,
                    <>
                      &ldquo;About this framework&rdquo; gives its version, its status, a link to the official source, and
                      the date the source was checked.
                    </>,
                    <>
                      Under &ldquo;Requirements and mapped controls&rdquo;, each requirement lists the canonical controls it
                      maps to. Filter by keyword, or show only official or only analyst mappings.
                    </>,
                    <>
                      Where a framework publishes its own cross-references to another framework, they appear as
                      &ldquo;Links to other frameworks&rdquo;.
                    </>,
                  ]}
                  links={[
                    { href: `/frameworks/${readFramework.id}/`, label: `Open ${readFramework.short_name}` },
                    { href: "/frameworks/", label: "All frameworks" },
                  ]}
                />
              ) : null}

              {taxonomy ? (
                <Task
                  id="task-risks"
                  question="Which controls address a particular AI risk?"
                  steps={[
                    <>
                      Open the risk taxonomy. Risks are grouped by dimension
                      {taxonomy.dimensions.length > 1
                        ? `, such as ${taxonomy.dimensions[0].name} or ${taxonomy.dimensions[taxonomy.dimensions.length - 1].name}`
                        : ""}
                      .
                    </>,
                    <>
                      Narrow the list by dimension or lifecycle stage{hasTopRisks ? ", or tick “ABS top risks only”" : ""}.
                    </>,
                    <>
                      Each risk lists its mitigating controls, with the reason for each. Select a control for its evidence
                      examples and framework mappings.
                    </>,
                  ]}
                  links={[
                    ...(hasTopRisks ? [{ href: "/risks/?top=1", label: "ABS top risks" }] : [{ href: "/risks/", label: "Open the risk taxonomy" }]),
                    ...(stage ? [{ href: `/risks/?stage=${stage.id}`, label: `Risks at stage ${stage.number}, ${stage.name}` }] : []),
                  ]}
                />
              ) : null}

              <Task
                id="task-data"
                question="I want the data in BigQuery or Google Sheets."
                steps={[
                  <>
                    Open Downloads. <span className="font-mono text-[13px]">mappings.csv</span> has one row per mapping, with
                    framework and control names repeated so that it stands on its own. Other files hold the controls,
                    frameworks, requirements, links, and risks, and <span className="font-mono text-[13px]">crosswalk.json</span>{" "}
                    holds everything.
                  </>,
                  <>
                    In Google Sheets, import a CSV file. Each file has a header row with snake_case column names.
                  </>,
                  <>
                    In BigQuery, load each file as a table, skip one header row, and give the column names and types
                    yourself. The Downloads page lists them for every file, with ready-made bq commands and example
                    queries.
                  </>,
                ]}
                note="The data is licensed under CC BY 4.0. The Downloads page gives the suggested credit."
                links={[{ href: "/downloads/", label: "Open Downloads" }]}
              />
            </ul>
          </Section>

          {/* ------------------------------------------------------------ Matrix */}
          <Section
            id="read-matrix"
            title="Reading the matrix"
            intro="Every canonical control against every framework, so you can see at a glance where frameworks agree and where they are silent."
          >
            <Reading
              items={[
                {
                  label: "Rows and columns",
                  text: `Each row is a canonical control, grouped under its domain. Each column is a framework. On a phone the matrix starts as a list; the Layout buttons switch between grid and list.`,
                },
                {
                  label: "A cell",
                  text: (
                    <>
                      The strongest mapping from any requirement of that framework to that control.
                      <ul className="mt-2 space-y-2">
                        {(
                          [
                            ["full", "At least one requirement is equivalent to, or broader than, the control."],
                            ["partial", "The strongest mapping is partial or narrower."],
                            ["related", "The framework touches the topic but does not call for the control. Does not count as coverage."],
                            ["none", "Shown as a blank cell."],
                          ] as const
                        ).map(([level, text]) => (
                          <li key={level} className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
                            <span>
                              <CoverageBadge level={level} />
                            </span>
                            <span>{text}</span>
                          </li>
                        ))}
                      </ul>
                      <span className="mt-2 block">Select a cell to see the requirements behind it.</span>
                    </>
                  ),
                },
                {
                  label: "Percentages",
                  text: (
                    <>
                      The figure under each framework name is its <a href="#term-coverage" className="link">coverage</a>: the
                      share of the controls shown that it maps to in full or in part. Domain rows give the same figure for one
                      domain. Because the figures use only the controls shown, they change when you filter.
                    </>
                  ),
                },
                {
                  label: "Coverage by framework",
                  text: (
                    <>
                      The table below the matrix gives each framework&rsquo;s controls covered, its coverage, and its{" "}
                      <a href="#term-weighted-coverage" className="link">weighted coverage</a>, which counts a partial mapping
                      as half. For example, with 10 controls shown, a framework with 6 full and 2 partial has coverage of 80%
                      and weighted coverage of 70%.
                    </>
                  ),
                },
                {
                  label: "Filters",
                  text: "Domain, lifecycle stage, and Singapore core 5 narrow the view. Your choices are kept in the address bar, so you can bookmark or share exactly what you see.",
                },
              ]}
            />
            <p className="mt-4 max-w-3xl text-sm text-muted">
              Frameworks differ in how finely they are written, so a higher percentage does not make one framework better or
              stricter than another.
            </p>
            <More href="/methodology/#coverage">Methodology: how coverage is computed</More>
          </Section>

          {/* ------------------------------------------------------------ Gap */}
          <Section
            id="read-gap"
            title="Reading the gap analysis"
            intro="If you already meet one framework, what would another ask of you in addition?"
          >
            <Reading
              items={[
                {
                  label: "Baseline and target",
                  text: "The baseline is the framework you already meet. The target is the one you want to meet. Each requirement of the target is checked on its own, through the canonical controls it maps to (related mappings are left out).",
                },
                {
                  label: "The four results",
                  text: (
                    <ul className="space-y-2">
                      {(
                        [
                          ["covered", "The baseline fully covers every one of those controls, and the requirement asks for no more than they do."],
                          [
                            "partly-covered",
                            "The baseline covers at least one of them, but the test for covered is not met. A requirement that is broader than a control, or only partly overlaps it, is never more than partly covered.",
                          ],
                          ["gap", "The baseline covers none of them."],
                          ["not-assessed", "The requirement has no control to compare through: it is unmapped, or has related mappings only."],
                        ] as const
                      ).map(([status, text]) => (
                        <li key={status} className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                          <span>
                            <GapBadge status={status} />
                          </span>
                          <span>{text}</span>
                        </li>
                      ))}
                    </ul>
                  ),
                },
                {
                  label: "Each result card",
                  text: "Under “Canonical controls involved”, the label after the target’s name says how the target requirement relates to that control, and the label after the baseline’s name says how strongly the baseline covers it.",
                },
                {
                  label: "What is listed",
                  text: "By default only gaps and partly covered requirements are listed. Tick the box to see every requirement. Swap reverses the comparison, and Singapore core 5 limits the choice of frameworks.",
                },
              ]}
            />
            <p className="mt-4 max-w-3xl text-sm text-muted">
              &ldquo;Covered&rdquo; means that the mapped controls overlap. It does not mean that meeting the baseline makes a
              firm compliant with the target.
            </p>
            <More href="/methodology/#gap-analysis">Methodology: how the gap analysis is computed</More>
          </Section>

          {/* ------------------------------------------------------------ Frameworks */}
          <Section
            id="read-frameworks"
            title="Reading a framework"
            intro="The frameworks list, and each framework's own page."
          >
            <Reading
              items={[
                {
                  label: "The list",
                  text: "Each entry gives the framework’s publisher, jurisdiction, version, status (final, consultation, or superseded), and nature (for example regulation, supervisory guidance, or standard), with the date its source was last checked.",
                },
                {
                  label: "About this framework",
                  text: "Version, status, official source, retrieval date, a timeline and change notes where recorded, and the content policy. Paywalled standards are shown as identifiers and titles only, with our own one-line summaries.",
                },
                {
                  label: "Requirements",
                  text: (
                    <>
                      Grouped by the framework&rsquo;s own sections. Each requirement shows how it was checked (its{" "}
                      <a href="#term-verification" className="link">verification</a>), a paraphrased summary, a link to the
                      source, and the canonical controls it maps to, each with its <a href="#labels" className="link">labels</a>{" "}
                      and a one-sentence rationale. A requirement with no suitable control says so, with the reason.
                    </>
                  ),
                },
                {
                  label: "Links to other frameworks",
                  text: (
                    <>
                      Some frameworks publish their own cross-references to other frameworks. They are shown as{" "}
                      <a href="#term-link" className="link">links between frameworks</a> on the pages of both frameworks,
                      with an origin label that says who made them.
                    </>
                  ),
                },
              ]}
            />
            <More href="/methodology/#verification">Methodology: verification levels</More>
          </Section>

          {/* ------------------------------------------------------------ Controls */}
          <Section
            id="read-controls"
            title="Reading a control"
            intro="The control library, and each control's own page."
          >
            <Reading
              items={[
                {
                  label: "The library",
                  text: `All ${plural(cw.controls.length, "canonical control")} by domain. Search by keyword or identifier, or filter by lifecycle stage. Each control shows the risk tiers it applies to and how many frameworks map to it.`,
                },
                {
                  label: "Control profile",
                  text: (
                    <>
                      The <a href="#term-risk-tier" className="link">risk tiers</a> at which the control is normally expected,
                      synthetic evidence examples, and its <a href="#term-lifecycle-stage" className="link">lifecycle stages</a>.
                    </>
                  ),
                },
                {
                  label: "Mappings by framework",
                  text: "Every requirement that maps to this control, grouped by framework. The coverage label beside each framework is its strongest mapping. “No mapping from” lists the frameworks that do not address the control.",
                },
                ...(cw.risk_taxonomies.length > 0
                  ? [
                      {
                        label: "Risks mitigated",
                        text: "The risks in the risk taxonomy that list this control as a mitigating control.",
                      },
                    ]
                  : []),
              ]}
            />
          </Section>

          {/* ------------------------------------------------------------ Risks */}
          <Section
            id="read-risks"
            title="Reading the risk taxonomy"
            intro={
              taxonomy
                ? `The risks that a framework itself sets out, grouped by its own dimensions. This dataset holds ${cw.risk_taxonomies.map((t) => t.name).join(", ")}.`
                : "The risks that a framework itself sets out, grouped by its own dimensions."
            }
          >
            <Reading
              items={[
                {
                  label: "A risk",
                  text: (
                    <>
                      An identifier, a short title, a paraphrased summary, the lifecycle stages at which it arises, how it was
                      checked, and a link to the source. Some carry the <TopRiskBadge /> tag.
                    </>
                  ),
                },
                {
                  label: "Mitigating controls",
                  text: "The canonical controls that mitigate the risk, each with labels and a rationale. Unless marked official, these are this project’s judgement. They do not feed the coverage or gap figures.",
                },
                {
                  label: "Source discrepancies",
                  text: "Where the source documents disagree with each other, both readings are recorded in a highlighted box rather than quietly resolved.",
                },
                {
                  label: "Filters",
                  text: "Dimension, ABS top risks only, and lifecycle stage. They are kept in the address bar.",
                },
              ]}
            />
            <More href="/methodology/#risk-taxonomy">Methodology: risk taxonomy</More>
          </Section>

          {/* ------------------------------------------------------------ Labels */}
          <Section
            id="labels"
            title="Labels on a mapping"
            intro="Every mapping shows the same labels in the same order. Each one answers a different question."
          >
            <div className="relative max-w-3xl overflow-x-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Labels on a mapping">
              <table className="w-full min-w-[34rem] text-left text-sm">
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
                  <tr>
                    <th scope="row" className="px-3 py-2.5 align-top font-semibold">
                      <a href="#term-origin" className="link">Origin</a>
                    </th>
                    <td className="px-3 py-2.5 align-top">Who made this mapping?</td>
                    <td className="px-3 py-2.5 align-top">
                      <span className="flex flex-wrap gap-1.5">
                        <OriginBadge origin="official" />
                        <OriginBadge origin="analyst" />
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-3 py-2.5 align-top font-semibold">
                      <a href="#term-relationship" className="link">Relationship</a>
                    </th>
                    <td className="px-3 py-2.5 align-top">How much of the control does the requirement ask for?</td>
                    <td className="px-3 py-2.5 align-top">
                      <span className="flex flex-wrap gap-1.5">
                        {(["equivalent", "broader", "narrower", "partial", "related"] as const).map((r) => (
                          <RelationshipBadge key={r} relationship={r} />
                        ))}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-3 py-2.5 align-top font-semibold">
                      <a href="#term-confidence" className="link">Confidence</a>
                    </th>
                    <td className="px-3 py-2.5 align-top">How firm is the basis for the mapping?</td>
                    <td className="px-3 py-2.5 align-top">
                      <span className="flex flex-wrap gap-1.5">
                        <ConfidenceBadge confidence="high" />
                        <ConfidenceBadge confidence="medium" />
                        <ConfidenceBadge confidence="low" />
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-3 py-2.5 align-top font-semibold">
                      <a href="#term-review" className="link">Review</a>
                    </th>
                    <td className="px-3 py-2.5 align-top">Did an independent reviewer agree with it?</td>
                    <td className="px-3 py-2.5 align-top">
                      <span className="flex flex-wrap gap-1.5">
                        <ReviewBadge status="agreed" />
                        <ReviewBadge status="disputed" />
                        <ReviewBadge status="unreviewed" />
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-3 py-2.5 align-top font-semibold">
                      <a href="#term-verification" className="link">Verification</a>
                    </th>
                    <td className="px-3 py-2.5 align-top">
                      How was the requirement itself checked? Shown on the requirement, not the mapping.
                    </td>
                    <td className="px-3 py-2.5 align-top">
                      <span className="flex flex-wrap gap-1.5">
                        <VerificationBadge verification="primary" />
                        <VerificationBadge verification="secondary" />
                        <VerificationBadge verification="unverified" />
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <More href="/methodology/#relationships">Methodology: the full definitions and tests</More>
          </Section>

          {/* ------------------------------------------------------------ Glossary */}
          <Section id="glossary" title="Glossary" intro="Plain-language definitions, in alphabetical order. The Methodology page has the full rules.">
            <dl className="max-w-3xl divide-y divide-line border-y border-line" data-testid="glossary">
              {hasTopRisks ? (
                <Term id="abs-top-risk" term="ABS top risk">
                  A tag in the {taxonomy?.name ?? "risk taxonomy"} marking risks highlighted as top risks by the Association of
                  Banks in Singapore (ABS). Where the source documents disagree on which risks carry it, the disagreement is
                  shown on the risk taxonomy page.
                </Term>
              ) : null}
              <Term id="baseline-target" term="Baseline and target" more={{ href: "/methodology/#gap-analysis", label: "Gap analysis rules" }}>
                The two frameworks in a gap analysis. The baseline is the one you already meet; the target is the one you want
                to meet. Each target requirement is marked covered, partly covered, gap, or not assessed.
              </Term>
              <Term id="canonical-control" term="Canonical control">
                One entry in this project&rsquo;s own library of {plural(cw.controls.length, "control")} in{" "}
                {plural(cw.domains.length, "domain")}, such as an AI use-case inventory. Each has a stable identifier (for
                example {control?.id ?? "CC-INV-01"}), a summary, the risk tiers it applies to, and evidence examples. Every
                framework is mapped to this library, and frameworks are compared through it, not against each other.
              </Term>
              <Term id="confidence" term="Confidence" more={{ href: "/methodology/#confidence", label: "Confidence levels" }}>
                How firm the basis for a mapping is. <strong>High</strong>: explicit text in a primary source that was
                checked. <strong>Medium</strong>: a reasonable reading that needs interpretation, or based on secondary
                commentary. <strong>Low</strong>: analogy or inference, or the requirement text was not verified.
              </Term>
              <Term id="coverage" term="Coverage" more={{ href: "/methodology/#coverage", label: "How coverage is computed" }}>
                How strongly a framework calls for a control, taken from its strongest mapping to it: <strong>full</strong>{" "}
                (equivalent or broader), <strong>partial</strong> (partial or narrower), <strong>related only</strong>, or no
                mapping. A framework&rsquo;s coverage percentage is the share of controls it covers in full or in part.
                Related-only controls do not count.
              </Term>
              <Term id="crosswalk" term="Crosswalk">
                A side-by-side mapping that shows where different frameworks ask for the same thing. This one maps{" "}
                {plural(cw.frameworks.length, "framework")} to one shared library of canonical controls.
              </Term>
              <Term id="domain" term="Domain">
                One of the {cw.domains.length} groups the canonical controls are organised into
                {cw.domains.length > 0 ? `: ${listOf(cw.domains.map((d) => d.name))}` : ""}.
              </Term>
              <Term id="evidence" term="Evidence example">
                An illustrative artefact that would show a control is in place, such as an inventory export or an attestation
                record. All are synthetic.
              </Term>
              <Term id="framework" term="Framework">
                A published set of AI governance expectations: a regulation, supervisory guidance, a voluntary framework, a
                standard, or industry guidance. Each records its version, its status (final, consultation, or superseded), its
                official source, and the date the source was checked.
              </Term>
              {lens.length > 0 ? (
                <Term id="fsi-lens" term="Singapore core 5">
                  A one-click preset that narrows the matrix, the gap analysis, and the frameworks list to the core frameworks
                  for financial institutions in Singapore: {listOf(lensNames)}. Press the button again to show every framework.
                </Term>
              ) : null}
              <Term id="lifecycle-stage" term="Lifecycle stage" more={{ href: "/methodology/#lifecycle", label: "Lifecycle stages" }}>
                {cw.lifecycle_stages.length > 0
                  ? `The ${cw.lifecycle_stages.length} stages of an AI use case taken from Project MindForge: ${cw.lifecycle_stages.map((s) => s.name.toLowerCase()).join("; ")}. `
                  : "A stage of the AI use case lifecycle. "}
                The tags on controls are this project&rsquo;s judgement. Controls that apply across the enterprise are shown as
                &ldquo;not stage specific&rdquo;.
              </Term>
              <Term id="link" term="Link between frameworks" more={{ href: "/methodology/#origin", label: "Mapping origin" }}>
                A direct cross-reference from a requirement of one framework to a section or requirement of another, such as
                the cross-references a framework publishes itself. Published ones are imported exactly as printed, and all of
                them are kept separate from the mappings to canonical controls.
              </Term>
              <Term id="mapping" term="Mapping">
                A link from one framework requirement to one canonical control. Each carries a relationship type, a one-sentence
                rationale, a confidence level, an origin, a review status, and a source.
              </Term>
              <Term id="origin" term="Origin" more={{ href: "/methodology/#origin", label: "Mapping origin" }}>
                Where a mapping came from. <strong>Official</strong>: published by the framework&rsquo;s own authors and
                imported as stated. <strong>Analyst</strong>: this project&rsquo;s own judgement, which is the default.
              </Term>
              <Term id="relationship" term="Relationship type" more={{ href: "/methodology/#relationships", label: "Relationship types" }}>
                How much of the control the requirement asks for, read as &ldquo;the requirement is &hellip; the
                control&rdquo;. <strong>Equivalent</strong>: same scope and intent. <strong>Broader</strong>: covers the
                control and goes beyond it. <strong>Narrower</strong>: covers only a subset or a specific case of it.{" "}
                <strong>Partial</strong>: the two overlap, and each has elements the other lacks. <strong>Related</strong>:
                same topic, but the requirement does not itself call for the control, so it does not count as coverage.
              </Term>
              <Term id="requirement" term="Requirement">
                One citable expectation of a framework, at the level a practitioner would cite it: a principle, a numbered
                paragraph or group of paragraphs, an article, a subcategory, or an annex control. Summaries are paraphrased,
                with a link to the source.
              </Term>
              <Term id="review" term="Review status" more={{ href: "/methodology/#review", label: "Review status" }}>
                Whether an independent reviewer, who did not draft the mapping, agreed with its relationship type and
                confidence. <strong>Agreed</strong> also covers a dispute that was decided and applied.{" "}
                <strong>Disputed</strong>: the reviewer disagreed and no decision is recorded yet.{" "}
                <strong>Not yet reviewed</strong>: the review has not covered it. Disputed mappings still count in the
                figures.
              </Term>
              <Term id="risk-taxonomy" term="Risk taxonomy" more={{ href: "/methodology/#risk-taxonomy", label: "Risk taxonomy" }}>
                A framework&rsquo;s own list of AI risks, grouped by its own dimensions, with each risk mapped to the canonical
                controls that mitigate it.
              </Term>
              <Term id="risk-tier" term="Risk tier" more={{ href: "/methodology/#limitations", label: "Known limitations" }}>
                An illustrative three-level scale (low, medium, and high) for an AI use case. Each control lists the tiers at
                which it is normally expected. It is not a regulatory classification, and a firm&rsquo;s own tiering may differ.
              </Term>
              <Term id="verification" term="Verification" more={{ href: "/methodology/#verification", label: "Verification levels" }}>
                How a requirement was checked when it was drafted. <strong>Primary</strong>: against the publisher&rsquo;s own
                text. <strong>Secondary</strong>: against reputable commentary only. <strong>Unverified</strong>: not yet
                checked, so treat it with caution. Only a mapping on a requirement checked against the primary source can
                have high confidence.
              </Term>
              <Term id="weighted-coverage" term="Weighted coverage" more={{ href: "/methodology/#coverage", label: "How coverage is computed" }}>
                Like the coverage percentage, but a partial mapping counts as half a control and a full mapping as one. It is
                always equal to or lower than the plain coverage percentage.
              </Term>
            </dl>
          </Section>

          {/* ------------------------------------------------------------ Limits */}
          <Section id="limits" title="Before you rely on it">
            <ul className="max-w-3xl list-disc space-y-2 pl-6">
              <li>
                The mappings are analyst judgement, drafted with AI assistance and challenged by independent AI reviewers.
                They are not endorsed by any regulator or standards body.
              </li>
              <li>Coverage of a control is not compliance. The percentages are indicative and should not be used to rank frameworks.</li>
              <li>
                Frameworks change. Each one shows the date its source was checked; this data is as of{" "}
                <time dateTime={cw.data_as_of}>{formatDate(cw.data_as_of)}</time>.
              </li>
              <li>Nothing here is legal advice. Read the source documents before you rely on a framework&rsquo;s requirements.</li>
            </ul>
            <More href="/methodology/#limitations">Methodology: known limitations</More>
          </Section>
        </div>
      </PageBody>
    </>
  );
}
