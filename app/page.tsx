import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowIcon, containerClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";
import { buildCoverageIndex, frameworkCoverage, fsiLensFrameworks } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import { ABOUT_PATH, AUTHOR_NAME, LENS_LABEL } from "@/lib/site";

const fmt = (n: number) => n.toLocaleString("en-GB");

/** One box of the diagram that shows how frameworks, requirements, and controls fit together. */
function FlowNode({ value, label, testId, children }: { value: number; label: string; testId: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-page p-4">
      <p className="flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular-nums tracking-tight" data-testid={testId}>
          {fmt(value)}
        </span>
        <span className="font-semibold">{label}</span>
      </p>
      <p className="mt-1 text-sm text-muted">{children}</p>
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
      <span className="lg:max-w-[8rem]">{children}</span>
    </div>
  );
}

export default function HomePage() {
  const cw = getCrosswalk();
  const lens = fsiLensFrameworks(cw.frameworks);
  const index = buildCoverageIndex(cw.mappings);

  return (
    <div>
      {/* First screen: who made it, what it is, who it is for, and three ways in. */}
      <section aria-labelledby="home-heading" className="border-b border-line bg-surface" data-testid="home-hero">
        <div className={`${containerClass} py-8 sm:py-10`}>
          <p className="mb-3 text-sm font-medium text-muted" data-testid="home-byline">
            Open data and tools by{" "}
            <Link href={`${ABOUT_PATH}#author`} className="link">
              {AUTHOR_NAME}
            </Link>
          </p>
          <h1 id="home-heading" className="max-w-5xl text-3xl font-semibold tracking-tight sm:text-[2.5rem] sm:leading-[1.15]">
            AI governance frameworks for financial institutions in Singapore, mapped to one control library
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-muted">
            This free, open crosswalk maps the requirements of {cw.frameworks.length} AI governance frameworks to one
            control library. It shows where the frameworks agree, where they differ, and what a move from one to another
            would involve.
          </p>
          <p className="mt-2 max-w-3xl text-muted">It serves risk, compliance, and data teams in financial institutions.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3" data-testid="home-tasks">
            <Link href="/matrix/" className={primaryButtonClass} data-testid="home-task">
              Compare all frameworks
            </Link>
            <Link href="/gap/" className={secondaryButtonClass} data-testid="home-task">
              See what one framework adds to another
            </Link>
            <Link href="/controls/" className={secondaryButtonClass} data-testid="home-task">
              Look up a control
            </Link>
            <Link href="/downloads/" className="link ml-1 inline-flex min-h-11 items-center font-medium">
              Download the data
            </Link>
          </div>
        </div>
      </section>

      <div className={`${containerClass} space-y-10 py-8 sm:py-10`}>
        <figure className="rounded-lg border border-line bg-surface p-4 sm:p-5" data-testid="home-diagram">
          <figcaption className="sr-only">How the crosswalk fits together</figcaption>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4">
            <FlowNode value={cw.frameworks.length} label={cw.frameworks.length === 1 ? "framework" : "frameworks"} testId="stat-frameworks">
              Published AI governance principles, guidelines, standards, and regulation.
            </FlowNode>
            <FlowLink>have</FlowLink>
            <FlowNode
              value={cw.requirements.length}
              label={cw.requirements.length === 1 ? "requirement" : "requirements"}
              testId="stat-requirements"
            >
              What each framework asks for, clause by clause.
            </FlowNode>
            <FlowLink>
              <span className="tabular-nums" data-testid="stat-mappings">
                {fmt(cw.mappings.length)}
              </span>{" "}
              {cw.mappings.length === 1 ? "mapping links" : "mappings link"} them to
            </FlowLink>
            <FlowNode value={cw.controls.length} label={cw.controls.length === 1 ? "control" : "controls"} testId="stat-canonical-controls">
              One library in {cw.domains.length} domains. The crosswalk compares every framework against it.
            </FlowNode>
          </div>
        </figure>

        {lens.length > 0 ? (
          <section aria-labelledby="home-coverage" data-testid="home-coverage" className="max-w-3xl">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 id="home-coverage" className="text-2xl font-semibold tracking-tight">
                Coverage by framework
              </h2>
              <Link href="/matrix/" className="link inline-flex min-h-11 items-center gap-1.5 font-medium">
                See all {cw.frameworks.length} frameworks
                <ArrowIcon />
              </Link>
            </div>
            <div className="mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left text-sm">
                <caption className="border-b border-line bg-surface px-3 py-2 text-left text-muted">
                  {LENS_LABEL}: the share of the {cw.controls.length} controls each framework covers in full or in part.
                  Coverage is not compliance.
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Framework
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      Controls covered
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      Coverage
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {lens.map((f) => {
                    const c = frameworkCoverage(index, f.id, cw.controls);
                    return (
                      <tr key={f.id} data-framework-id={f.id}>
                        <th scope="row" className="px-3 py-2 font-medium">
                          <Link href={`/frameworks/${f.id}/`} className="link">
                            {f.short_name}
                          </Link>
                        </th>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {c.covered} of {c.total}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          <span className="inline-flex items-center justify-end gap-2">
                            <span aria-hidden="true" className="hidden h-2 w-32 overflow-hidden rounded-full border border-line-strong sm:block">
                              <span className="block h-full bg-accent" style={{ width: `${c.percent}%` }} />
                            </span>
                            {c.percent}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <p className="text-muted" data-testid="home-trust">
          AI agents drafted, reviewed, and adjudicated these mappings. No human has yet checked each one.{" "}
          <Link href="/methodology/#limitations" className="link">
            See known limitations
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
