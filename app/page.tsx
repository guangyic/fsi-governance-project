import Link from "next/link";
import { StatusBadge } from "@/components/Badges";
import { cardClass, primaryButtonClass } from "@/components/ui";
import { formatDate, fsiLensFrameworks } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import { LENS_PARAM, LENS_VALUE } from "@/lib/site";

const VIEWS = [
  {
    href: "/frameworks/",
    title: "Framework view",
    text: "Pick a framework and read its requirements next to the canonical controls each one maps to.",
  },
  {
    href: "/matrix/",
    title: "Coverage matrix",
    text: "See every canonical control against every framework, with coverage percentages by framework and by domain.",
  },
  {
    href: "/gap/",
    title: "Gap analysis",
    text: "Choose a baseline framework and a target framework, and list the target requirements the baseline does not cover.",
  },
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
    <div className="space-y-12">
      <section className="max-w-3xl">
        <p className="mb-3 text-sm font-medium text-muted">Open dataset and explorer</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
          AI governance frameworks for Singapore financial services, mapped to one control library
        </h1>
        <p className="mt-4 text-lg text-muted">
          Banks and insurers face several overlapping AI governance frameworks. This crosswalk maps the requirements of
          each one to a single library of canonical controls, so that you can see where frameworks agree, where they
          differ, and what moving from one to another would involve. Every mapping carries a relationship type, a
          rationale, a confidence level, its origin (official or analyst), and a link to its source.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/matrix/" className={primaryButtonClass}>
            Open the coverage matrix
          </Link>
          <Link
            href="/frameworks/"
            className="inline-flex min-h-11 items-center rounded-md border border-line-strong px-4 py-2.5 text-base font-semibold hover:bg-surface"
          >
            Browse frameworks
          </Link>
        </div>
      </section>

      <section aria-labelledby="counts-heading">
        <h2 id="counts-heading" className="sr-only">
          The dataset in numbers
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className={`${cardClass} flex flex-col-reverse`}>
              <dt className="text-sm text-muted">{s.label}</dt>
              <dd className="text-3xl font-semibold tabular-nums" data-testid={`stat-${s.label.toLowerCase().replace(/\s+/g, "-")}`}>
                {s.value.toLocaleString("en-GB")}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted">
          Data as of <time dateTime={cw.data_as_of}>{formatDate(cw.data_as_of)}</time>, the latest date on which a
          framework source was retrieved.
          {disputed > 0 ? (
            <>
              {" "}
              {disputed === 1
                ? "1 mapping is flagged as disputed by the independent review and awaits a decision by the maintainer."
                : `${disputed} mappings are flagged as disputed by the independent review and await a decision by the maintainer.`}
            </>
          ) : null}
        </p>
      </section>

      {lens.length > 0 ? (
        <section aria-labelledby="lens-heading" className="rounded-lg border border-line bg-surface p-5 sm:p-7">
          <h2 id="lens-heading" className="text-2xl font-semibold tracking-tight">
            FSI lens
          </h2>
          <p className="mt-2 max-w-3xl text-muted">
            One click narrows the explorer to the {lens.length === 1 ? "framework" : `${lens.length} frameworks`} that a
            Singapore financial institution is most likely to be assessed against or to benchmark with.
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
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={`/matrix/?${LENS_PARAM}=${LENS_VALUE}`}
              className={primaryButtonClass}
              data-testid="fsi-lens-cta"
            >
              Open the matrix with the FSI lens
            </Link>
            <Link
              href={`/gap/?${LENS_PARAM}=${LENS_VALUE}`}
              className="inline-flex min-h-11 items-center rounded-md border border-line-strong bg-page px-4 py-2.5 text-base font-semibold hover:bg-raised"
            >
              Gap analysis with the FSI lens
            </Link>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="views-heading">
        <h2 id="views-heading" className="text-2xl font-semibold tracking-tight">
          Explore
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {VIEWS.map((v) => (
            <li key={v.href} className={`${cardClass} relative hover:bg-surface focus-within:bg-surface`}>
              <h3 className="text-lg font-semibold">
                <Link href={v.href} className="link after:absolute after:inset-0 after:content-['']">
                  {v.title}
                </Link>
              </h3>
              <p className="mt-1.5 text-sm text-muted">{v.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="domains-heading">
        <h2 id="domains-heading" className="text-2xl font-semibold tracking-tight">
          Control domains
        </h2>
        <p className="mt-2 max-w-3xl text-muted">
          The canonical control library is organised into {cw.domains.length} domains.
        </p>
        <ul className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {cw.domains.map((d) => {
            const count = cw.controls.filter((c) => c.domain === d.id).length;
            return (
              <li key={d.id} className="border-l-2 border-line pl-4">
                <h3 className="font-semibold">
                  <Link href={`/controls/#domain-${d.id}`} className="link">
                    {d.name}
                  </Link>{" "}
                  <span className="text-sm font-normal text-muted">
                    ({count} {count === 1 ? "control" : "controls"})
                  </span>
                </h3>
                <p className="mt-1 text-sm text-muted">{d.description}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
