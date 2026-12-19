import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/Badges";
import { ExternalLink, JumpNav, PageBody, PageHeader, cardClass } from "@/components/ui";
import { formatDate } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import {
  AUTHOR_LINKEDIN_URL,
  AUTHOR_NAME,
  AUTHOR_URL,
  GUIDE_PATH,
  ISSUES_URL,
  REPO_URL,
  SITE_NAME,
} from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why the FSI AI Governance Crosswalk exists, what it covers, how it was made, how it is licensed, how to report an error, and who made it.",
};

const CONTENTS = [
  { key: "why", label: "Why it exists" },
  { key: "scope", label: "What is in scope" },
  { key: "how-made", label: "How it was made" },
  { key: "licence", label: "Licence and credit" },
  { key: "source", label: "Source code and data" },
  { key: "contribute", label: "Report an error or contribute" },
  { key: "author", label: "About the author" },
] as const;

function Sub({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10 first:mt-0">
      <h3 id={id} className="scroll-mt-24 text-xl font-semibold tracking-tight">
        {title}
      </h3>
      <div className="prose-block mt-3">{children}</div>
    </section>
  );
}

export default function AboutPage() {
  const cw = getCrosswalk();
  const credit = `${AUTHOR_NAME}, ${SITE_NAME}, ${REPO_URL}, licensed under CC BY 4.0.`;

  return (
    <>
      <PageHeader
        title="About"
        intro={
          <p>
            What this crosswalk is for, what it covers and leaves out, how it was made, and who made it. For a walk through
            the tools, see{" "}
            <Link href={GUIDE_PATH} className="link">
              how to use
            </Link>
            .
          </p>
        }
      />

      <PageBody className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <JumpNav
            label="On this page"
            heading="On this page"
            items={CONTENTS.map((c) => ({ key: c.key, href: `#${c.key}`, label: c.label }))}
          />
        </div>

        <div className="min-w-0 max-w-3xl">
          <section aria-labelledby="project-heading" data-testid="about-project">
            <h2 id="project-heading" className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
              About the project
            </h2>
            <div className="mt-6">
              <Sub id="why" title="Why it exists">
                <p>
                  A bank or insurer in Singapore that uses AI answers to several frameworks at once: MAS principles and
                  guidelines, national frameworks from IMDA, international standards, and, for groups with overseas
                  exposure, regulation such as the EU AI Act. Each framework uses its own structure and vocabulary, and
                  risk and governance teams end up re-deriving the same comparison in spreadsheets.
                </p>
                <p>This project puts that comparison in the open, in a form that can be queried, challenged, and corrected:</p>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    one <strong>canonical control library</strong>, a neutral list of {cw.controls.length} controls with
                    stable identifiers, so that a single control such as an AI use-case inventory can be traced across every
                    framework;
                  </li>
                  <li>
                    <strong>typed mappings</strong> from each framework requirement to those controls, each with a
                    relationship type, a one-sentence rationale, a confidence level, and a source;
                  </li>
                  <li>
                    a <strong>record of disagreement</strong>: mappings that an independent reviewer challenged are logged
                    with the decision on each, not quietly resolved.
                  </li>
                </ul>
              </Sub>

              <Sub id="scope" title="What is in scope">
                <p>
                  {cw.frameworks.length} frameworks, chosen for their relevance to Singapore financial services. The data
                  is as of <time dateTime={cw.data_as_of}>{formatDate(cw.data_as_of)}</time>. Frameworks change, so treat
                  each framework&apos;s retrieval date as the limit of what the data knows.
                </p>
                <div className="relative overflow-x-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Frameworks in scope">
                  <table className="w-full min-w-[30rem] text-left text-sm" data-testid="about-frameworks">
                    <caption className="sr-only">Frameworks in scope, with their publisher and status</caption>
                    <thead className="bg-surface">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-semibold">
                          Framework
                        </th>
                        <th scope="col" className="px-3 py-2 font-semibold">
                          Publisher
                        </th>
                        <th scope="col" className="px-3 py-2 font-semibold">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {cw.frameworks.map((f) => (
                        <tr key={f.id}>
                          <th scope="row" className="px-3 py-2.5 align-top font-normal">
                            <Link href={`/frameworks/${f.id}/`} className="link font-medium">
                              {f.short_name}
                            </Link>
                          </th>
                          <td className="px-3 py-2.5 align-top text-muted">{f.publisher}</td>
                          <td className="px-3 py-2.5 align-top">
                            <StatusBadge status={f.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="font-semibold">Out of scope</p>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>Frameworks other than the {cw.frameworks.length} listed above.</li>
                  <li>
                    The suggested actions of the NIST Generative AI Profile, which is modelled as its list of risks only.
                  </li>
                  <li>Preliminary papers that state that they create no requirements.</li>
                  <li>
                    Control themes that have no good home in the current library. They are recorded as open questions for
                    a later version.
                  </li>
                  <li>Legal advice, and any judgement of whether an organisation complies with a framework.</li>
                </ul>
              </Sub>

              <Sub id="how-made" title="How it was made">
                <ol className="list-decimal space-y-1.5 pl-5">
                  <li>
                    The canonical control library was drafted first, so that frameworks are compared against a neutral set
                    of controls and not against each other.
                  </li>
                  <li>
                    For every framework, the current version, status, and official link were checked on the
                    publisher&apos;s site, and the retrieval date was recorded.
                  </li>
                  <li>
                    Requirements and mappings were drafted by AI research agents, working to a written mapping guide.
                  </li>
                  <li>
                    Separate AI reviewers, which had not drafted the mappings, challenged the relationship type and
                    confidence of each one.
                  </li>
                  <li>
                    A third AI agent, which had neither drafted nor reviewed any mapping, decided every dispute and recorded
                    the reason. No human has yet checked those decisions one by one, and any of them can be overturned.
                  </li>
                  <li>Automated checks validate every file against its schema on every change.</li>
                </ol>
                <p>
                  The{" "}
                  <Link href="/methodology/" className="link">
                    methodology
                  </Link>{" "}
                  explains each step, what every label means, how coverage is computed, and the{" "}
                  <Link href="/methodology/#limitations" className="link">
                    known limitations
                  </Link>
                  .
                </p>
              </Sub>

              <Sub id="licence" title="Licence and credit">
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Code</strong> (the explorer, scripts, and tests): MIT licence.
                  </li>
                  <li>
                    <strong>Data</strong> (the mappings, controls, requirements, and generated files): Creative Commons
                    Attribution 4.0 International (CC BY 4.0). You may share and adapt it, including commercially, if you
                    give credit and indicate any changes.
                  </li>
                </ul>
                <p>If you reuse the data, a suitable credit is:</p>
                <p className={`${cardClass} font-mono text-sm`} data-testid="about-credit">
                  {credit}
                </p>
                <p>
                  The framework documents themselves belong to their publishers. The dataset holds only paraphrased
                  summaries, identifiers, and short titles, with links to the sources.
                </p>
              </Sub>

              <Sub id="source" title="Source code and data">
                <p>
                  The full source code, the dataset in YAML, and the record of every review decision are in the{" "}
                  <ExternalLink href={REPO_URL}>source repository on GitHub</ExternalLink>. You do not need it to use this
                  site: the same data is on the{" "}
                  <Link href="/downloads/" className="link">
                    downloads
                  </Link>{" "}
                  page as JSON and as CSV files that load into BigQuery or Google Sheets.
                </p>
              </Sub>

              <Sub id="contribute" title="Report an error or contribute">
                <p>Corrections are welcome, especially from practitioners who work with these frameworks.</p>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Challenge a mapping.</strong> Open an issue that names the requirement and the control, says
                    what relationship type or confidence you would assign, and cites the source text that supports it.
                  </li>
                  <li>
                    <strong>Report a stale framework.</strong> If a framework has been updated, finalised, or superseded,
                    open an issue with the official link.
                  </li>
                  <li>
                    <strong>Propose a change.</strong> Edit the data in a pull request and explain your reasoning. Keep
                    summaries in your own words.
                  </li>
                </ul>
                <p>
                  <ExternalLink href={ISSUES_URL}>Open an issue on GitHub</ExternalLink>. Please include no employer,
                  client, or confidential information.
                </p>
              </Sub>
            </div>
          </section>

          <section aria-labelledby="author" data-testid="about-author" className="mt-14 border-t border-line pt-10">
            <h2 id="author" className="scroll-mt-24 text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
              About the author
            </h2>
            <div className="prose-block mt-4">
              <p>
                {AUTHOR_NAME} is an AI and data governance leader based in Singapore, with more than 8 years across data
                governance, data quality, and analytics.
              </p>
              <p>
                The work covers data governance operating models, data quality management, privacy and regulatory
                alignment (GDPR, DMA, EU AI Act, and PDPA), and AI governance frameworks (the IMDA Model AI Governance
                Framework, the OECD AI Principles, and the NIST AI RMF), including AI use-case inventories and approval
                workflows.
              </p>
              <p>
                Day to day, {AUTHOR_NAME} works with BigQuery, dbt, SQL, and Python, and builds with agentic AI coding
                tools.
              </p>
              <p className={`${cardClass} border-l-4 border-l-accent`} data-testid="personal-project-note">
                This crosswalk is personal work, published as an open-source project. It uses only public sources and
                contains no employer or client information.
              </p>
              <ul className="flex flex-wrap gap-x-6 gap-y-1">
                <li>
                  <ExternalLink href={AUTHOR_URL} className="link inline-block py-2">
                    GitHub
                  </ExternalLink>
                </li>
                <li>
                  <ExternalLink href={AUTHOR_LINKEDIN_URL} className="link inline-block py-2">
                    LinkedIn
                  </ExternalLink>
                </li>
              </ul>
            </div>
          </section>
        </div>
      </PageBody>
    </>
  );
}
