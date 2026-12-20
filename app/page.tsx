import Link from "next/link";
import { ArrowIcon, containerClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";
import { buildCoverageIndex, frameworkCoverage, fsiLensFrameworks } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import { ABOUT_PATH, AUTHOR_NAME, LENS_LABEL } from "@/lib/site";

const fmt = (n: number) => n.toLocaleString("en-GB");

/** One count of the compact diagram: the number and what it counts. */
function FlowNode({ value, label, testId }: { value: number; label: string; testId: string }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-1.5 rounded-lg border border-line bg-page px-3 py-2.5 sm:px-4 sm:py-3 lg:py-5">
      <span className="text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl lg:text-4xl" data-testid={testId}>
        {fmt(value)}
      </span>
      <span className="font-semibold">{label}</span>
    </li>
  );
}

/** The arrow between two counts. Decorative: the list order carries the meaning. */
function FlowArrow() {
  return (
    <li aria-hidden="true" className="hidden items-center justify-center text-accent lg:flex">
      <svg viewBox="0 0 16 16" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path d="M3 8h10M9 4l4 4-4 4" />
      </svg>
    </li>
  );
}

export default function HomePage() {
  const cw = getCrosswalk();
  const lens = fsiLensFrameworks(cw.frameworks);
  const index = buildCoverageIndex(cw.mappings);

  return (
    <div>
      {/* First screen: who made it, what it is, who it is for, three ways in, and the compact diagram. From lg up
          the band fills the first screen, so the coverage table starts below it. */}
      <div className="flex flex-col justify-center border-b border-line bg-surface lg:min-h-[calc(100svh-4rem-1px)]">
        <section aria-labelledby="home-heading" data-testid="home-hero">
          <div className={`${containerClass} pt-8 sm:pt-12`}>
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
              control library, for risk, compliance, and data teams. It shows where they agree, where they differ, and
              what moving between them involves.
            </p>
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

        <figure className={`${containerClass} pb-8 pt-8 sm:pb-12 lg:pb-24 lg:pt-14`} data-testid="home-diagram">
          <figcaption className="sr-only">
            How the crosswalk fits together: frameworks have requirements, and mappings link the requirements to the
            controls.
          </figcaption>
          <ol className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-[repeat(3,minmax(0,1fr)_auto)_minmax(0,1fr)]">
            <FlowNode value={cw.frameworks.length} label={cw.frameworks.length === 1 ? "framework" : "frameworks"} testId="stat-frameworks" />
            <FlowArrow />
            <FlowNode
              value={cw.requirements.length}
              label={cw.requirements.length === 1 ? "requirement" : "requirements"}
              testId="stat-requirements"
            />
            <FlowArrow />
            <FlowNode value={cw.mappings.length} label={cw.mappings.length === 1 ? "mapping" : "mappings"} testId="stat-mappings" />
            <FlowArrow />
            <FlowNode value={cw.controls.length} label={cw.controls.length === 1 ? "control" : "controls"} testId="stat-canonical-controls" />
          </ol>
        </figure>
      </div>

      <div className={`${containerClass} space-y-10 py-8 sm:py-10`}>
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
