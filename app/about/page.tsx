import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink, PageBody, PageHeader, cardClass } from "@/components/ui";
import { readReviewRecord } from "@/components/reference/records";
import { getCrosswalk } from "@/lib/data";
import { AUTHOR_LINKEDIN_URL, AUTHOR_NAME, AUTHOR_URL, ISSUES_URL, REPO_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description:
    "What the crosswalk is, who built it, why it exists, what it covers, how AI agents made the mappings, the licence, and how to report an error.",
};

function Part({ id, title, children, testId }: { id: string; title: string; children: ReactNode; testId?: string }) {
  return (
    <section aria-labelledby={id} className="mt-12 first:mt-0" data-testid={testId}>
      <h2 id={id} className="scroll-mt-24 text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="prose-block mt-3">{children}</div>
    </section>
  );
}

export default function AboutPage() {
  const cw = getCrosswalk();
  const rec = readReviewRecord();
  const n = (value: number) => value.toLocaleString("en-GB");

  return (
    <>
      <PageHeader
        title="About"
        intro={
          <p data-testid="about-summary">
            The crosswalk maps the requirements of {cw.frameworks.length} AI governance frameworks to one library of{" "}
            {cw.controls.length} controls. It shows where the frameworks agree, where they differ, and what a move from one
            to another would involve.
          </p>
        }
      />

      <PageBody>
        <div className="max-w-3xl">
          <Part id="author" title="About the author" testId="about-author">
            <p>
              {AUTHOR_NAME} is an AI and data governance leader based in Singapore, with more than 8 years in data
              governance, data quality, and analytics.
            </p>
            <p>
              That experience covers data governance operating models, data quality management, and privacy and regulatory
              alignment under the GDPR, DMA, EU AI Act, and PDPA. It also covers these AI governance frameworks: the
              Model AI Governance Framework of the Infocomm Media Development Authority (IMDA), the OECD AI Principles,
              and the NIST AI RMF. That work includes AI use-case inventories and approval workflows.
            </p>
            <p>
              {AUTHOR_NAME} works with BigQuery, dbt, SQL, and Python, and builds with agentic AI coding tools.
            </p>
            <p className={`${cardClass} border-l-4 border-l-accent`} data-testid="personal-project-note">
              {AUTHOR_NAME} built this crosswalk as a personal open-source project. It uses only public sources and contains
              no employer or client information.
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
          </Part>

          <Part id="why" title="Why it exists">
            <p>
              A Singapore bank or insurer that uses AI answers to several frameworks at once. These include guidance from
              the Monetary Authority of Singapore (MAS), national frameworks from IMDA, and international standards. Groups
              with overseas exposure also face laws such as the EU AI Act.
            </p>
            <p>
              Each framework uses its own structure and vocabulary, so risk and governance teams rebuild the same comparison
              in spreadsheets. The crosswalk makes that comparison once, in public, where anyone can check and correct it.
            </p>
          </Part>

          <Part id="scope" title="Scope">
            <p>
              The crosswalk covers {cw.frameworks.length} frameworks from MAS, IMDA, the Hong Kong Monetary Authority (HKMA),
              the EU, NIST, ISO/IEC, and OWASP.{" "}
              <Link href="/frameworks/" className="link">
                See all {cw.frameworks.length} frameworks
              </Link>
              .
            </p>
            <p className="font-semibold">Out of scope</p>
            <ul className="list-disc space-y-1 pl-5" data-testid="about-out-of-scope">
              <li>Frameworks other than those {cw.frameworks.length}.</li>
              <li>The suggested actions of the NIST Generative AI Profile. The crosswalk models only its list of risks.</li>
              <li>Preliminary papers that state that they create no requirements.</li>
              <li>Control themes with no home in the current library. The project records them as open questions.</li>
              <li>Legal advice, and any judgement of whether an organisation complies with a framework.</li>
            </ul>
          </Part>

          <Part id="how-made" title="How it was made">
            <p>
              AI agents drafted, reviewed, and adjudicated the mappings, and no human has yet checked each decision.
              Drafters worked to a written mapping guide. Separate AI reviewers challenged each mapping, and a third AI
              agent decided every dispute and recorded the reason.
              {rec ? ` The reviewers checked ${n(rec.reviewed)} mappings and links, and the adjudicator recorded ${n(rec.decided)} decisions.` : ""}{" "}
              <Link href="/methodology/" className="link">
                Read the methodology
              </Link>{" "}
              or the{" "}
              <Link href="/methodology/#limitations" className="link">
                known limitations
              </Link>
              .
            </p>
          </Part>

          <Part id="licence" title="Licence and data">
            <p>
              The code uses the MIT licence, and the data uses CC BY 4.0. The{" "}
              <Link href="/downloads/" className="link">
                Data page
              </Link>{" "}
              holds every file and the{" "}
              <Link href="/downloads/#licence" className="link" data-testid="about-credit-link">
                suggested credit
              </Link>
              . The <ExternalLink href={REPO_URL}>source repository</ExternalLink> holds the code, the data in YAML, and
              every review decision.
            </p>
          </Part>

          <Part id="contribute" title="Report an error">
            <p>The project welcomes corrections, especially from practitioners who work with these frameworks.</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Challenge a mapping.</strong> Name the requirement ID and the control ID, say which relationship
                type or confidence you would assign, and cite the source text.
              </li>
              <li>
                <strong>Report a stale framework.</strong> If a framework has been updated, finalised, or superseded, give
                the official link.
              </li>
              <li>
                <strong>Propose a change.</strong> Edit the data in a pull request and explain your reasoning. Keep summaries
                in your own words.
              </li>
              <li>
                <strong>Suggest a control.</strong> Other projects depend on the stable control IDs, so propose a new or
                changed control in an issue first.
              </li>
            </ul>
            <p>
              <a
                href={`${ISSUES_URL}/new`}
                rel="noopener noreferrer"
                className="link"
                data-testid="report-issue-link"
              >
                Open an issue on GitHub
                <span aria-hidden="true"> ↗</span>
                <span className="sr-only"> (external site)</span>
              </a>
              . Include no employer, client, or confidential information.
            </p>
          </Part>
        </div>
      </PageBody>
    </>
  );
}
