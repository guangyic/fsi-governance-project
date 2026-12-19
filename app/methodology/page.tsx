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
  VerificationBadge,
} from "@/components/Badges";
import { PageBody, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "How the crosswalk mappings were made and reviewed, what the labels mean, how coverage is computed, and the known limitations.",
};

const CONTENTS = [
  ["how", "How the mappings were made"],
  ["relationships", "Relationship types"],
  ["confidence", "Confidence levels"],
  ["origin", "Mapping origin"],
  ["verification", "Verification levels"],
  ["review", "Review status"],
  ["coverage", "How coverage is computed"],
  ["gap-analysis", "How the gap analysis is computed"],
  ["lifecycle", "Lifecycle stages"],
  ["risk-taxonomy", "Risk taxonomy"],
  ["copyright", "Copyright approach"],
  ["limitations", "Known limitations"],
  ["disclaimer", "Not legal advice"],
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-12 first:mt-0">
      <h2 id={id} className="scroll-mt-4 text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="prose-block mt-3">{children}</div>
    </section>
  );
}

function DefTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: { key: string; cells: ReactNode[] }[];
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[32rem] text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-surface">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.key}>
              {r.cells.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="px-3 py-2.5 align-top font-normal">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="px-3 py-2.5 align-top">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MethodologyPage() {
  const cw = getCrosswalk();
  return (
    <>
      <PageHeader
        title="Methodology"
        intro="How the crosswalk was built and reviewed, what each label means, how the figures are computed, and what the dataset cannot tell you."
      />

      <PageBody className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        <nav
          aria-label="On this page"
          className="rounded-lg border border-line bg-surface p-4 lg:sticky lg:top-24 lg:self-start lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
        >
          <h2 className="text-sm font-semibold lg:text-xs lg:uppercase lg:tracking-wide lg:text-muted">On this page</h2>
          <ol className="mt-2 grid grid-cols-1 gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2 lg:grid-cols-1 lg:gap-0 lg:border-l lg:border-line">
            {CONTENTS.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="link inline-block py-1 lg:-ml-px lg:block lg:border-l-2 lg:border-transparent lg:py-1.5 lg:pl-3 lg:text-muted lg:no-underline lg:hover:border-line-strong lg:hover:text-ink lg:hover:underline"
                >
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 max-w-3xl">
          <Section id="how" title="How the mappings were made">
            <ol className="list-decimal space-y-2 pl-6">
              <li>
                <strong>A canonical control library came first.</strong> The {cw.controls.length} canonical controls in{" "}
                {cw.domains.length} domains were drafted before any mapping, each with a stable identifier, a summary, a
                risk tier applicability, and evidence examples. See the{" "}
                <Link href="/controls/" className="link">
                  control library
                </Link>
                .
              </li>
              <li>
                <strong>Requirements were drafted from primary sources.</strong> For each framework, AI research agents
                drafted the list of requirements from the publisher's own documents, with web verification of the current
                version, the status (final, consultation, or superseded), and the official URL. Each framework records its
                source URL and the date it was retrieved. Where a framework had been renamed, replaced, or amended, the
                current version is used and the change is recorded in the framework's change notes.
              </li>
              <li>
                <strong>Mappings were drafted against the control library.</strong> Each requirement was mapped to every
                canonical control it materially touches, usually one to three. Every mapping carries a relationship type, a
                one-sentence rationale, a confidence level, a mapping origin, and a source link. A requirement with no suitable control is
                listed as unmapped, with a reason.
              </li>
              <li>
                <strong>Independent AI reviewers challenged the mappings.</strong> Separate AI reviewers that did not
                draft the mappings challenged the relationship type and the confidence level of each one.
              </li>
              <li>
                <strong>Disagreements are logged, not resolved silently.</strong> Every disagreement is recorded in{" "}
                <span className="font-mono text-sm">review/disputed.md</span> in the repository, together with the decision
                taken on it and the reason. The maintainer, Guang Yi Chua, delegated adjudication to a third AI agent that had neither
                drafted nor reviewed any mapping. No human has yet checked those decisions one by one, and each can be
                overturned. The rules they apply are in <span className="font-mono text-sm">docs/DECISIONS.md</span>.
              </li>
              <li>
                <strong>The dataset is validated automatically.</strong> A validation script checks every file against its
                JSON Schema, checks for orphan and duplicate identifiers, and confirms that every mapping has a rationale and
                a source.
              </li>
            </ol>
            <p>The data shown here is as of {formatDate(cw.data_as_of)}, the latest retrieval date across all frameworks.</p>
          </Section>

          <Section id="relationships" title="Relationship types">
            <p>Read each type as "the requirement is ... the canonical control".</p>
            <DefTable
              caption="Relationship types"
              head={["Type", "Meaning", "Test"]}
              rows={[
                {
                  key: "equivalent",
                  cells: [
                    <RelationshipBadge key="b" relationship="equivalent" />,
                    "Same scope and intent.",
                    "Meeting one would meet the other.",
                  ],
                },
                {
                  key: "broader",
                  cells: [
                    <RelationshipBadge key="b" relationship="broader" />,
                    "The requirement fully covers the control and goes beyond it.",
                    "Meeting the requirement meets the control, but not the reverse.",
                  ],
                },
                {
                  key: "narrower",
                  cells: [
                    <RelationshipBadge key="b" relationship="narrower" />,
                    "The requirement covers only a subset or a specific case of the control.",
                    "Meeting the control meets the requirement, but not the reverse.",
                  ],
                },
                {
                  key: "partial",
                  cells: [
                    <RelationshipBadge key="b" relationship="partial" />,
                    "The scopes overlap, and each has elements the other lacks.",
                    "Neither fully satisfies the other.",
                  ],
                },
                {
                  key: "related",
                  cells: [
                    <RelationshipBadge key="b" relationship="related" />,
                    "Same topic, but the requirement does not itself call for the control.",
                    "Useful context only. Does not count as coverage.",
                  ],
                },
              ]}
            />
            <p>Five rules govern how the tests are applied.</p>
            <ul className="list-disc space-y-1 pl-6">
              <li>
                <strong>One topic at a time.</strong> A mapping is judged on the part of the requirement that addresses the
                control's topic. What else the requirement asks is carried by its other mappings.
              </li>
              <li>
                <strong>Parents and children.</strong> A parent requirement, such as a MindForge Consideration, is judged on
                its own statement. Its Practices carry their own mappings.
              </li>
              <li>
                <strong>Risk descriptions.</strong> A text that describes a risk and prescribes nothing is related to the
                controls that mitigate it. This is why the NIST generative AI profile, modelled here as its 12 risks, has
                related mappings only and shows no coverage.
              </li>
              <li>
                <strong>Limited population.</strong> A requirement that matches a control but applies only to some systems
                or firms, such as high-risk systems, is narrower.
              </li>
              <li>
                <strong>Graded wording.</strong> An expectation that an institution should consider something is still a
                call for it. A measure that is only mentioned as an option or an example is related.
              </li>
            </ul>
          </Section>

          <Section id="confidence" title="Confidence levels">
            <DefTable
              caption="Confidence levels"
              head={["Level", "Meaning"]}
              rows={[
                {
                  key: "high",
                  cells: [
                    <ConfidenceBadge key="b" confidence="high" />,
                    "Explicit textual basis in a primary source that was checked. Allowed only where the requirement itself was verified against the primary source.",
                  ],
                },
                {
                  key: "medium",
                  cells: [
                    <ConfidenceBadge key="b" confidence="medium" />,
                    "A reasonable reading that needs some interpretation, or the basis is secondary commentary.",
                  ],
                },
                {
                  key: "low",
                  cells: [
                    <ConfidenceBadge key="b" confidence="low" />,
                    "Analogy or inference, or the requirement text is unverified.",
                  ],
                },
              ]}
            />
            <p>A mapping on an unverified requirement cannot have high confidence.</p>
          </Section>

          <Section id="origin" title="Mapping origin">
            <p>Every mapping, link between frameworks, and risk to control mapping records where it came from.</p>
            <DefTable
              caption="Mapping origins"
              head={["Origin", "Meaning"]}
              rows={[
                {
                  key: "official",
                  cells: [
                    <OriginBadge key="b" origin="official" />,
                    "Published by the framework's own authors and imported as stated. This project did not make the judgement, it recorded it.",
                  ],
                },
                {
                  key: "analyst",
                  cells: [<OriginBadge key="b" origin="analyst" />, "This project's own judgement. This is the default."],
                },
              ]}
            />
            <p>
              Some frameworks publish their own mapping to other frameworks. Those are imported as{" "}
              <strong>links between frameworks</strong>, shown on the framework pages, and they are kept separate from the
              mappings to canonical controls. Where a published mapping cites an earlier numbering of the target, such as
              the section numbers of a consultation paper that has since been finalised, the link points to the current
              reference and the earlier citation is kept in a note. Earlier numbering is never presented as current.
            </p>
            <p>
              An analyst mapping that contradicts an official one is not resolved in favour of either. Official links are
              imported as printed, analyst mappings follow the text of each requirement, and the difference is logged in{" "}
              <span className="font-mono text-sm">review/disputed.md</span> and left visible.
            </p>
            <p>You can filter by origin on each framework page and each control page.</p>
          </Section>

          <Section id="verification" title="Verification levels">
            <p>Each requirement records how its content was checked when it was drafted.</p>
            <DefTable
              caption="Verification levels on requirements"
              head={["Level", "Meaning"]}
              rows={[
                {
                  key: "primary",
                  cells: [
                    <VerificationBadge key="b" verification="primary" />,
                    "The requirement was checked against the publisher's own text.",
                  ],
                },
                {
                  key: "secondary",
                  cells: [
                    <VerificationBadge key="b" verification="secondary" />,
                    "The requirement was checked against reputable commentary only.",
                  ],
                },
                {
                  key: "unverified",
                  cells: [
                    <VerificationBadge key="b" verification="unverified" />,
                    "The requirement was drafted from recall and has not been checked. Treat it with caution.",
                  ],
                },
              ]}
            />
          </Section>

          <Section id="review" title="Review status">
            <DefTable
              caption="Review status of mappings"
              head={["Status", "Meaning"]}
              rows={[
                {
                  key: "agreed",
                  cells: [
                    <ReviewBadge key="b" status="agreed" />,
                    "The independent reviewer agreed with the relationship type and the confidence level, or a dispute about the mapping was decided in adjudication and the result applied.",
                  ],
                },
                {
                  key: "disputed",
                  cells: [
                    <ReviewBadge key="b" status="disputed" />,
                    "The independent reviewer disagreed, and no decision has been recorded yet.",
                  ],
                },
                {
                  key: "unreviewed",
                  cells: [<ReviewBadge key="b" status="unreviewed" />, "The independent review has not yet covered this mapping."],
                },
              ]}
            />
            <p>Disputed mappings still count in the coverage and gap figures, as drafted, until a decision is recorded. Official and analyst mappings count in the same way.</p>
          </Section>

          <Section id="coverage" title="How coverage is computed">
            <p>
              The <strong>coverage strength</strong> of a framework for a canonical control is taken from the strongest
              mapping between any of the framework's requirements and that control:
            </p>
            <DefTable
              caption="Coverage strength by strongest relationship"
              head={["Shown as", "Strongest mapping", "Strength"]}
              rows={[
                { key: "full", cells: [<CoverageBadge key="b" level="full" />, "Equivalent or broader", "1"] },
                { key: "partial", cells: [<CoverageBadge key="b" level="partial" />, "Partial or narrower", "0.5"] },
                {
                  key: "related",
                  cells: [<CoverageBadge key="b" level="related" />, "Related", "0 (shown separately from no mapping)"],
                },
                { key: "none", cells: [<CoverageBadge key="b" level="none" />, "None", "0"] },
              ]}
            />
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>Coverage percentage</strong> of a framework is the share of canonical controls for which its
                strength is above 0. Related-only controls do not count.
              </li>
              <li>
                <strong>Weighted coverage</strong> is the mean strength across the same controls, so a partial mapping counts
                as half.
              </li>
              <li>
                <strong>Domain coverage</strong> applies the same two calculations to the controls of one domain.
              </li>
            </ul>
            <p>
              Percentages are rounded to whole numbers. On the{" "}
              <Link href="/matrix/" className="link">
                matrix
              </Link>
              , the figures are computed over the controls currently shown, so they change when you filter by domain.
            </p>
          </Section>

          <Section id="gap-analysis" title="How the gap analysis is computed">
            <p>
              For a baseline framework and a target framework, each requirement of the target is assessed on its own. Take
              the canonical controls that the requirement maps to with any relationship other than related, then look at
              the baseline's coverage strength for each of those controls.
            </p>
            <DefTable
              caption="Gap analysis results"
              head={["Result", "Rule"]}
              rows={[
                {
                  key: "covered",
                  cells: [<GapBadge key="b" status="covered" />, "The baseline has full strength on all of those controls, and the requirement is equivalent or narrower to each of them, so meeting the control would meet the requirement."],
                },
                {
                  key: "partly",
                  cells: [
                    <GapBadge key="b" status="partly-covered" />,
                    "The baseline has strength above 0 on at least one of those controls, but the test for covered is not met. A requirement that is broader than a control, or only partly overlaps it, asks for something the control lacks, so it is never more than partly covered.",
                  ],
                },
                {
                  key: "gap",
                  cells: [<GapBadge key="b" status="gap" />, "The baseline has no strength on any of those controls."],
                },
                {
                  key: "na",
                  cells: [
                    <GapBadge key="b" status="not-assessed" />,
                    "The requirement has no such controls: it is unmapped, or has related mappings only.",
                  ],
                },
              ]}
            />
            <p>
              The comparison runs through the canonical controls. It does not compare the text of the two frameworks
              directly, so a result of "covered" means that the mapped controls overlap, not that the baseline satisfies the
              target requirement in every detail.
            </p>
          </Section>

          <Section id="lifecycle" title="Lifecycle stages">
            {cw.lifecycle_stages.length > 0 ? (
              <>
                <p>
                  Canonical controls can be tagged with the lifecycle stages at which they mainly operate. The{" "}
                  {cw.lifecycle_stages.length} stages are taken from the Project MindForge AI risk management handbooks:
                </p>
                <ol className="list-decimal space-y-1 pl-6" data-testid="lifecycle-stages">
                  {cw.lifecycle_stages.map((s) => (
                    <li key={s.id}>
                      <strong>{s.name}</strong>
                      {s.description ? `: ${s.description}` : ""}
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p>Canonical controls can be tagged with the lifecycle stages at which they mainly operate.</p>
            )}
            <ul className="list-disc space-y-2 pl-6">
              <li>
                The stage names come from the source. The <strong>tags on controls are analyst judgement</strong>: the
                source does not assign canonical controls to stages.
              </li>
              <li>
                Enterprise-level controls that are not tied to a stage carry no tag. They are shown as "not stage specific"
                and appear only when no stage filter is active.
              </li>
              <li>
                With one or more stages selected on the controls list, the matrix, or the risk taxonomy, an item is shown
                when it is tagged with at least one of the selected stages. On the matrix, coverage percentages are then
                computed over the controls shown.
              </li>
            </ul>
          </Section>

          <Section id="risk-taxonomy" title="Risk taxonomy">
            <p>
              The{" "}
              <Link href="/risks/" className="link">
                risk taxonomy
              </Link>{" "}
              holds the risks that a framework itself sets out, grouped by the framework's own dimensions.
              {cw.risk_taxonomies.length > 0
                ? ` This dataset holds ${cw.risk_taxonomies.length === 1 ? "1 taxonomy" : `${cw.risk_taxonomies.length} taxonomies`}: ${cw.risk_taxonomies.map((t) => t.name).join(", ")}.`
                : " This dataset does not include one yet."}
            </p>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                Each risk has an identifier, a short title, a paraphrased summary, its lifecycle stages, and a flag for the
                ABS top risk tag where the source applies one.
              </li>
              <li>
                Each risk is mapped to the canonical controls that mitigate it, with a rationale, a confidence level, a
                mapping origin, and a review status. Unless marked official, these mappings are analyst judgement.
              </li>
              <li>
                Where the source documents disagree with each other, for example on how many risks carry the top risk tag,
                the disagreement is recorded in the data and shown on the page as a source discrepancy. It is not resolved
                silently.
              </li>
              <li>Risk to control mappings do not feed the coverage or gap figures, which use requirement mappings only.</li>
            </ul>
          </Section>

          <Section id="copyright" title="Copyright approach">
            <ul className="list-disc space-y-2 pl-6">
              <li>
                Requirement summaries are paraphrased in our own words, with a link to the source. At most a short phrase is
                quoted. Source text is not copied in bulk.
              </li>
              <li>
                ISO/IEC 42001 is a paywalled standard. For it, the dataset holds only clause and control identifiers, short
                titles, and our own one-line summaries. Frameworks treated this way are marked "identifiers and titles
                only" on their page.
              </li>
              <li>The framework documents remain the property of their publishers. Always refer to the source for the text.</li>
            </ul>
          </Section>

          <Section id="limitations" title="Known limitations">
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>The mappings are analyst judgement.</strong> They are not endorsed by any regulator or standards
                body, and another analyst could reasonably map some requirements differently.
              </li>
              <li>
                <strong>AI-assisted drafting can contain errors.</strong> Requirements and mappings were drafted by AI agents
                and may misread or misstate a source. The verification, confidence, and review labels show how much checking
                each item has had.
              </li>
              <li>
                <strong>Frameworks change.</strong> Each framework has a retrieval date. Later amendments, new editions, and
                finalised consultations are not reflected until the dataset is updated.
              </li>
              <li>
                <strong>Granularity differs between frameworks.</strong> One framework may state in a single principle what
                another spreads over many clauses, so the percentages are indicative and should not be read as precise
                scores or used to rank frameworks.
              </li>
              <li>
                <strong>Coverage of a control does not mean compliance.</strong> A mapping shows that a framework addresses
                a topic. It says nothing about whether a firm's implementation would satisfy the framework.
              </li>
              <li>
                <strong>Risk tiers are illustrative.</strong> Risk tier applicability uses a three-tier scale (low, medium,
                and high) chosen for illustration. It is not a regulatory classification, and a firm's own tiering may
                differ.
              </li>
              <li>
                <strong>Examples are synthetic.</strong> The evidence examples are illustrative and do not describe any real
                organisation.
              </li>
            </ul>
          </Section>

          <Section id="disclaimer" title="Not legal advice">
            <p className="rounded-lg border-l-4 border-accent bg-surface p-4" data-testid="disclaimer">
              This crosswalk is provided for information and education only. It is not legal, regulatory, or compliance
              advice, and it does not create any professional relationship. It is not affiliated with, or endorsed by, any
              of the publishers of the frameworks it covers. Read the source documents, and take advice from qualified
              professionals, before making any decision that relies on a framework's requirements.
            </p>
          </Section>
        </div>
      </PageBody>
    </>
  );
}
