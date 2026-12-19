import Link from "next/link";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/Badges";
import {
  ArrowIcon,
  ExternalLink,
  SectionHeading,
  cardClass,
  cardTitleLinkClass,
  containerClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import { formatDate, fsiLensFrameworks } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import {
  ABOUT_PATH,
  AUTHOR_LINKEDIN_URL,
  AUTHOR_NAME,
  AUTHOR_URL,
  GUIDE_PATH,
  LENS_PARAM,
  LENS_VALUE,
  REPO_URL,
} from "@/lib/site";

/** The example control used to explain what a canonical control is. */
const EXAMPLE_CONTROL_ID = "CC-INV-01";

const SECONDARY_VIEWS = [
  {
    href: "/controls/",
    title: "Control library",
    text: "Browse the canonical controls by domain, with risk tier applicability, evidence examples, and every mapping.",
  },
  {
    href: "/risks/",
    title: "Risk taxonomy",
    text: "Read AI risks by dimension and lifecycle stage, with the canonical controls that mitigate each one.",
  },
  {
    href: "/downloads/",
    title: "Downloads",
    text: "Take the full dataset as JSON or as CSV files that load into BigQuery or Google Sheets.",
  },
  {
    href: "/methodology/",
    title: "Methodology",
    text: "How the mappings were made and reviewed, what the labels mean, and the known limitations.",
  },
];

/** One box of the diagram that shows how frameworks, requirements, and controls fit together. */
function FlowNode({ value, label, children }: { value: number; label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-page p-4 sm:p-5">
      <p className="flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular-nums tracking-tight">{value.toLocaleString("en-GB")}</span>
        <span className="font-semibold">{label}</span>
      </p>
      <p className="mt-1.5 text-sm text-muted">{children}</p>
    </div>
  );
}

/** The link between two boxes of the diagram: an arrow and a short label, down on narrow screens and across on wide ones. */
function FlowLink({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 py-1 pl-5 text-sm font-medium text-muted lg:flex-col lg:justify-center lg:gap-1 lg:py-0 lg:pl-0 lg:text-center">
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="h-5 w-5 shrink-0 rotate-90 text-accent lg:rotate-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      >
        <path d="M3 8h10M9 4l4 4-4 4" />
      </svg>
      <span className="lg:max-w-[7rem]">{children}</span>
    </div>
  );
}

export default function HomePage() {
  const cw = getCrosswalk();
  const lens = fsiLensFrameworks(cw.frameworks);
  const disputed = cw.mappings.filter((m) => m.review_status === "disputed").length;
  const exampleControl = cw.controls.find((c) => c.id === EXAMPLE_CONTROL_ID);
  const stats = [
    { label: "Frameworks", value: cw.frameworks.length },
    { label: "Requirements", value: cw.requirements.length },
    { label: "Canonical controls", value: cw.controls.length },
    { label: "Mappings", value: cw.mappings.length },
  ];
  const lensPhrase = lens.length === 1 ? "the one framework" : `the ${lens.length} frameworks`;

  const steps = [
    {
      href: "/matrix/",
      question: "Where do the frameworks agree and differ?",
      title: "See the big picture",
      text: (
        <>
          Open the coverage matrix: controls down the side, frameworks across the top, and how fully each framework
          covers each control.
          {lens.length > 0 ? ` The FSI lens keeps only ${lensPhrase} most relevant to Singapore financial institutions.` : null}
        </>
      ),
      action: "Open the matrix",
    },
    {
      href: "/gap/",
      question: "What does moving from one framework to another involve?",
      title: "Compare two frameworks",
      text: "Run a gap analysis: choose a baseline, such as the framework you already work to, and a target. It lists the target requirements that the baseline does not cover.",
      action: "Run a gap analysis",
    },
    {
      href: "/frameworks/",
      question: "What does one framework ask for?",
      title: "Read one framework",
      text: "Pick a framework and read its requirements next to the canonical controls that each one maps to.",
      action: "Browse frameworks",
    },
    {
      href: "/controls/",
      question: "Why is something mapped the way it is?",
      title: "Check the reasoning",
      text: "Open any control to see every mapping to it, each with a rationale, a confidence level, and a link to the source text.",
      action: "Open the control library",
    },
  ];

  return (
    <div>
      {/* Hero: what this is, who it is for, and what to do first, in one screen. */}
      <section aria-labelledby="home-heading" className="border-b border-line bg-surface">
        <div className={`${containerClass} grid grid-cols-1 gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center lg:gap-16`}>
          <div>
            <p className="mb-3 text-sm font-medium text-muted" data-testid="home-byline">
              An open dataset and explorer by{" "}
              <Link href={`${ABOUT_PATH}#author`} className="link">
                {AUTHOR_NAME}
              </Link>
            </p>
            <h1 id="home-heading" className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-[2.75rem] sm:leading-[1.12]">
              AI governance frameworks for Singapore financial services, mapped to one control library
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-muted">
              A free, open tool that lines up the requirements of {cw.frameworks.length} AI governance frameworks against
              one shared list of controls, so that you can see where the frameworks agree, where they differ, and what
              moving from one to another would involve.
            </p>
            <p className="mt-3 max-w-2xl text-muted">
              For risk, compliance, and data teams at banks and insurers, and anyone who needs to compare AI governance
              frameworks. Nothing to install and no sign-in.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/matrix/" className={primaryButtonClass}>
                Open the coverage matrix
              </Link>
              <a href="#how-to-use" className={secondaryButtonClass}>
                New here? See how to use it
              </a>
            </div>
            <nav aria-label="On this page" className="mt-6 text-sm">
              <ul className="flex flex-wrap items-center gap-x-1 gap-y-1 text-muted">
                <li className="mr-1">On this page:</li>
                {[
                  ["#what-this-is", "What this is"],
                  ["#how-to-use", "How to use"],
                  ["#about-author", "About the author"],
                ].map(([href, label], i) => (
                  <li key={href} className="flex items-center gap-1">
                    {i > 0 ? <span aria-hidden="true">·</span> : null}
                    <a href={href} className="link inline-flex min-h-10 items-center px-1">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <section aria-labelledby="counts-heading" className="rounded-lg border border-line bg-page p-5 sm:p-6">
            <h2 id="counts-heading" className="text-sm font-semibold text-muted">
              The dataset in numbers
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col-reverse border-l-2 border-accent pl-3">
                  <dt className="text-sm text-muted">{s.label}</dt>
                  <dd
                    className="text-3xl font-semibold tabular-nums tracking-tight"
                    data-testid={`stat-${s.label.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    {s.value.toLocaleString("en-GB")}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
              Every mapping carries a relationship type, a rationale, a confidence level, its origin (official or
              analyst), and a link to its source.
            </p>
            <p className="mt-2 text-sm text-muted">
              Data as of <time dateTime={cw.data_as_of}>{formatDate(cw.data_as_of)}</time>, the latest date on which a
              framework source was retrieved.
              {disputed > 0 ? (
                <>
                  {" "}
                  {disputed === 1
                    ? "1 mapping is flagged as disputed by the independent review and awaits a decision."
                    : `${disputed} mappings are flagged as disputed by the independent review and await a decision.`}
                </>
              ) : null}
            </p>
          </section>
        </div>
      </section>

      <div className={`${containerClass} space-y-16 py-12 sm:space-y-20 sm:py-16`}>
        {/* Context: the problem, the idea of a crosswalk, and the vocabulary used everywhere else. */}
        <section aria-labelledby="what-this-is" data-testid="home-what">
          <SectionHeading id="what-this-is" eyebrow="Context" title="What this is">
            <p>
              A bank or insurer in Singapore that uses AI answers to several frameworks at once: MAS principles and
              guidelines, national frameworks from IMDA, international standards, and, for groups with overseas exposure,
              regulation such as the EU AI Act. Each one is written differently, so risk and governance teams end up
              re-deriving the same comparison in spreadsheets. This site does that comparison once, in the open, where it
              can be checked and corrected.
            </p>
          </SectionHeading>

          <figure className="mt-8 rounded-lg border border-line bg-surface p-4 sm:p-6">
            <figcaption className="mb-4 text-sm font-semibold text-muted">How the crosswalk fits together</figcaption>
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4">
              <FlowNode value={cw.frameworks.length} label={cw.frameworks.length === 1 ? "framework" : "frameworks"}>
                Published AI governance principles, guidelines, standards, and regulation.
              </FlowNode>
              <FlowLink>are broken down into</FlowLink>
              <FlowNode value={cw.requirements.length} label={cw.requirements.length === 1 ? "requirement" : "requirements"}>
                The individual things each framework asks for.
              </FlowNode>
              <FlowLink>{`${cw.mappings.length.toLocaleString("en-GB")} ${cw.mappings.length === 1 ? "mapping links" : "mappings link"} them to`}</FlowLink>
              <FlowNode value={cw.controls.length} label={cw.controls.length === 1 ? "canonical control" : "canonical controls"}>
                One neutral list of controls, in {cw.domains.length} domains, that every framework is compared against.
              </FlowNode>
            </div>
          </figure>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
            <div>
              <h3 className="text-lg font-semibold">Key terms</h3>
              <dl className="mt-3 divide-y divide-line border-y border-line">
                {[
                  [
                    "Crosswalk",
                    "A side-by-side comparison of frameworks. Here, every framework is compared through one shared set of controls, so any two can be read against each other.",
                  ],
                  [
                    "Requirement",
                    "One thing a framework asks for, at the level a practitioner would cite.",
                  ],
                  [
                    "Canonical control",
                    <>
                      A neutral, framework-independent statement of something an organisation does to govern AI, with a
                      stable identifier.{" "}
                      {exampleControl ? (
                        <>
                          For example,{" "}
                          <Link href={`/controls/${exampleControl.id}/`} className="link">
                            {exampleControl.title} ({exampleControl.id})
                          </Link>
                          .
                        </>
                      ) : null}
                    </>,
                  ],
                  [
                    "Mapping",
                    "A link from one requirement to one canonical control, with a relationship type, a one-sentence rationale, a confidence level, and a source.",
                  ],
                  [
                    "Coverage",
                    "How fully a framework's requirements ask for a control, from its strongest mapping: full, partial, or none. A related mapping on its own does not count.",
                  ],
                ].map(([term, def]) => (
                  <div key={term as string} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
                    <dt className="font-semibold">{term}</dt>
                    <dd className="text-muted">{def}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="space-y-4">
              <div className={cardClass}>
                <h3 className="font-semibold">Where the data comes from</h3>
                <p className="mt-1.5 text-sm text-muted">
                  Public framework documents only. Each framework records its version, status, official link, and the date
                  it was retrieved. Summaries are paraphrased, with a link to the source.
                </p>
              </div>
              <div className={`${cardClass} border-l-4 border-l-accent`}>
                <h3 className="font-semibold">What it is not</h3>
                <p className="mt-1.5 text-sm text-muted">
                  Not legal advice, and not a compliance assessment. The mappings are analyst judgement, drafted and
                  reviewed with AI assistance, and are not endorsed by any regulator or standards body. Coverage of a
                  control is not compliance.{" "}
                  <Link href="/methodology/#limitations" className="link">
                    Known limitations
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How to use: a short path through the tools, ending at the full guide. */}
        <section aria-labelledby="how-to-use" data-testid="home-how-to-use">
          <SectionHeading id="how-to-use" eyebrow="Getting started" title="How to use it">
            <p>
              Four steps cover most questions. Filters are kept in the page address, so you can share any view by copying
              its link.
            </p>
          </SectionHeading>

          <ol className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {steps.map((s, i) => (
              <li
                key={s.href}
                data-testid="home-step"
                className="group relative flex flex-col rounded-lg border border-line bg-page p-5 hover:border-line-strong hover:bg-surface focus-within:border-line-strong focus-within:bg-surface sm:p-6"
              >
                <p className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-ink"
                  >
                    {i + 1}
                  </span>
                  <span className="text-sm font-medium text-muted">{s.question}</span>
                </p>
                <h3 className="mt-3 text-xl font-semibold tracking-tight">
                  <Link href={s.href} className={cardTitleLinkClass}>
                    <span className="sr-only">Step {i + 1}: </span>
                    {s.title}
                  </Link>
                </h3>
                <p className="mt-2 flex-1 text-muted">{s.text}</p>
                <p aria-hidden="true" className="mt-5 flex items-center gap-1.5 font-semibold text-accent">
                  {s.action}
                  <ArrowIcon />
                </p>
              </li>
            ))}
          </ol>

          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href={GUIDE_PATH} className="link inline-flex min-h-10 items-center gap-1.5 font-semibold" data-testid="guide-link">
              Read the full guide
              <ArrowIcon />
            </Link>
            <span className="text-muted">Each tool explained in more detail, with what every label means.</span>
          </p>

          <h3 className="mt-10 text-lg font-semibold">More in the explorer</h3>
          <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SECONDARY_VIEWS.map((v) => (
              <li
                key={v.href}
                className={`${cardClass} group relative hover:border-line-strong hover:bg-surface focus-within:border-line-strong focus-within:bg-surface`}
              >
                <h4 className="flex items-center justify-between gap-2 font-semibold">
                  <Link href={v.href} className={cardTitleLinkClass}>
                    {v.title}
                  </Link>
                  <span className="text-accent">
                    <ArrowIcon />
                  </span>
                </h4>
                <p className="mt-1.5 text-sm text-muted">{v.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {lens.length > 0 ? (
          <section
            aria-labelledby="lens-heading"
            className="grid grid-cols-1 gap-6 rounded-lg border border-line bg-surface p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10"
          >
            <div>
              <h2 id="lens-heading" className="text-2xl font-semibold tracking-tight">
                FSI lens
              </h2>
              <p className="mt-2 max-w-2xl text-muted">
                A preset for financial services. One click narrows the explorer to {lensPhrase} that a Singapore financial
                institution is most likely to be assessed against or to benchmark with.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {lens.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 rounded-md border border-line bg-page px-3 py-1.5 text-sm">
                    <Link href={`/frameworks/${f.id}/`} className="link font-medium">
                      {f.short_name}
                    </Link>
                    <StatusBadge status={f.status} />
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-3 lg:flex-col lg:items-stretch">
              <Link href={`/matrix/?${LENS_PARAM}=${LENS_VALUE}`} className={primaryButtonClass} data-testid="fsi-lens-cta">
                Open the matrix with the FSI lens
              </Link>
              <Link href={`/gap/?${LENS_PARAM}=${LENS_VALUE}`} className={secondaryButtonClass}>
                Gap analysis with the FSI lens
              </Link>
            </div>
          </section>
        ) : null}

        <section aria-labelledby="domains-heading">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div>
              <h2 id="domains-heading" className="text-2xl font-semibold tracking-tight">
                Control domains
              </h2>
              <p className="mt-2 max-w-3xl text-muted">
                The canonical control library is organised into {cw.domains.length} domains.
              </p>
            </div>
            <Link href="/controls/" className="link inline-block py-1 text-sm font-medium">
              All {cw.controls.length} controls
            </Link>
          </div>
          <ul className="mt-5 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
            {cw.domains.map((d) => {
              const count = cw.controls.filter((c) => c.domain === d.id).length;
              return (
                <li key={d.id} className="bg-page p-4 sm:p-5 sm:[&:last-child:nth-child(odd)]:col-span-2">
                  <h3 className="flex items-baseline justify-between gap-3 font-semibold">
                    <Link href={`/controls/#domain-${d.id}`} className="link">
                      {d.name}
                    </Link>
                    <span className="shrink-0 text-sm font-normal tabular-nums text-muted">
                      {count} {count === 1 ? "control" : "controls"}
                    </span>
                  </h3>
                  <p className="mt-1 text-sm text-muted">{d.description}</p>
                </li>
              );
            })}
          </ul>
        </section>

        {/* About the author: a short version of the About page. */}
        <section
          aria-labelledby="about-author"
          data-testid="home-about"
          className="grid grid-cols-1 gap-8 rounded-lg border border-line bg-surface p-5 sm:p-7 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12"
        >
          <div>
            <SectionHeading id="about-author" title="About the author" />
            <p className="mt-3 max-w-2xl text-muted">
              {AUTHOR_NAME} is an AI and data governance leader based in Singapore, with more than 8 years across data
              governance, data quality, and analytics. The work spans data governance operating models, privacy and
              regulatory alignment, and AI governance frameworks, including AI use-case inventories and approval
              workflows.
            </p>
            <p className="mt-3 max-w-2xl text-muted">
              This crosswalk is a personal, open-source project. It uses only public sources and contains no employer or
              client information.
            </p>
            <p className="mt-5 flex flex-wrap gap-3">
              <Link href={ABOUT_PATH} className={secondaryButtonClass} data-testid="about-link">
                About the project and the author
              </Link>
            </p>
          </div>
          <div className="space-y-3 text-sm lg:border-l lg:border-line lg:pl-12">
            <h3 className="font-semibold text-ink">Links</h3>
            <ul className="space-y-0.5">
              <li>
                <ExternalLink href={AUTHOR_URL} className="link inline-block py-1.5">
                  {AUTHOR_NAME} on GitHub
                </ExternalLink>
              </li>
              <li>
                <ExternalLink href={AUTHOR_LINKEDIN_URL} className="link inline-block py-1.5">
                  {AUTHOR_NAME} on LinkedIn
                </ExternalLink>
              </li>
              <li>
                <ExternalLink href={REPO_URL} className="link inline-block py-1.5">
                  Source code and data
                </ExternalLink>
              </li>
            </ul>
            <p className="text-muted">
              Code under the MIT licence, data under CC BY 4.0. Corrections are welcome: see{" "}
              <Link href={`${ABOUT_PATH}#contribute`} className="link">
                how to report an error
              </Link>
              .
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
