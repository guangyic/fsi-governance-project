import Link from "next/link";
import { StatusBadge } from "@/components/Badges";
import {
  cardClass,
  cardTitleLinkClass,
  containerClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import { formatDate, fsiLensFrameworks } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import { LENS_PARAM, LENS_VALUE } from "@/lib/site";

/** The three views that answer the questions the crosswalk exists for. */
const PRIMARY_VIEWS = [
  {
    href: "/matrix/",
    question: "Where frameworks agree and differ",
    title: "Coverage matrix",
    text: "See every canonical control against every framework, with coverage percentages by framework and by domain.",
    action: "Open the matrix",
  },
  {
    href: "/gap/",
    question: "What moving from one to another involves",
    title: "Gap analysis",
    text: "Choose a baseline framework and a target framework, and list the target requirements the baseline does not cover.",
    action: "Run a gap analysis",
  },
  {
    href: "/frameworks/",
    question: "What one framework asks for",
    title: "Framework view",
    text: "Pick a framework and read its requirements next to the canonical controls each one maps to.",
    action: "Browse frameworks",
  },
];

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

function Arrow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

export default function HomePage() {
  const cw = getCrosswalk();
  const lens = fsiLensFrameworks(cw.frameworks);
  const disputed = cw.mappings.filter((m) => m.review_status === "disputed").length;
  const stats = [
    { label: "Frameworks", value: cw.frameworks.length },
    { label: "Requirements", value: cw.requirements.length },
    { label: "Canonical controls", value: cw.controls.length },
    { label: "Mappings", value: cw.mappings.length },
  ];

  return (
    <div>
      <section aria-labelledby="home-heading" className="border-b border-line bg-surface">
        <div className={`${containerClass} grid grid-cols-1 gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center lg:gap-16`}>
          <div>
            <p className="mb-3 text-sm font-medium text-muted">Open dataset and explorer</p>
            <h1 id="home-heading" className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-[2.75rem] sm:leading-[1.12]">
              AI governance frameworks for Singapore financial services, mapped to one control library
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-muted">
              Banks and insurers face several overlapping AI governance frameworks. This crosswalk maps the requirements
              of each one to a single library of canonical controls, so that you can see where frameworks agree, where
              they differ, and what moving from one to another would involve.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/matrix/" className={primaryButtonClass}>
                Open the coverage matrix
              </Link>
              <Link href="/frameworks/" className={secondaryButtonClass}>
                Browse frameworks
              </Link>
            </div>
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

      <div className={`${containerClass} space-y-16 py-12 sm:py-16`}>
        <section aria-labelledby="views-heading">
          <h2 id="views-heading" className="text-2xl font-semibold tracking-tight">
            Start with a question
          </h2>
          <ul className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {PRIMARY_VIEWS.map((v) => (
              <li
                key={v.href}
                className="group relative flex flex-col rounded-lg border border-line bg-page p-5 hover:border-line-strong hover:bg-surface focus-within:border-line-strong focus-within:bg-surface sm:p-6"
              >
                <p className="text-sm font-medium text-muted">{v.question}</p>
                <h3 className="mt-1 text-xl font-semibold tracking-tight">
                  <Link href={v.href} className={cardTitleLinkClass}>
                    {v.title}
                  </Link>
                </h3>
                <p className="mt-2 flex-1 text-muted">{v.text}</p>
                <p aria-hidden="true" className="mt-5 flex items-center gap-1.5 font-semibold text-accent">
                  {v.action}
                  <Arrow />
                </p>
              </li>
            ))}
          </ul>

          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SECONDARY_VIEWS.map((v) => (
              <li
                key={v.href}
                className={`${cardClass} group relative hover:border-line-strong hover:bg-surface focus-within:border-line-strong focus-within:bg-surface`}
              >
                <h3 className="flex items-center justify-between gap-2 font-semibold">
                  <Link href={v.href} className={cardTitleLinkClass}>
                    {v.title}
                  </Link>
                  <span className="text-accent">
                    <Arrow />
                  </span>
                </h3>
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
                One click narrows the explorer to the {lens.length === 1 ? "framework" : `${lens.length} frameworks`} that
                a Singapore financial institution is most likely to be assessed against or to benchmark with.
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
      </div>
    </div>
  );
}
