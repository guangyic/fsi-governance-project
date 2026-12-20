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
import { ExternalLink, FactList, PageBody, PageHeader, primaryButtonClass, secondaryButtonClass } from "@/components/ui";
import { Code, DefTable, InShort, More, OnThisPage, Section, SubHeading, referenceGridClass } from "@/components/reference/ui";
import { readReviewRecord } from "@/components/reference/records";
import { REPO_URL } from "@/lib/site";
import { formatDate, plural } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "How the crosswalk mappings were made, reviewed, and adjudicated, the rules behind every label, how coverage is computed, what is out of scope or still open, and how to report an error.",
};

const CONTENTS = [
  ["in-short", "In short"],
  ["how", "How the mappings were made"],
  ["relationships", "Relationship types"],
  ["mapping-rules", "Rules for applying the tests"],
  ["drafting", "Drafting standard"],
  ["confidence", "Confidence levels"],
  ["origin", "Mapping origin"],
  ["verification", "Verification levels"],
  ["review", "Review status"],
  ["adjudication", "How disputes were adjudicated"],
  ["coverage", "How coverage is computed"],
  ["gap-analysis", "How the gap analysis is computed"],
  ["lifecycle", "Lifecycle stages"],
  ["risk-taxonomy", "Risk taxonomy"],
  ["design-decisions", "Design decisions"],
  ["scope", "What is out of scope"],
  ["open-questions", "What remains open"],
  ["copyright", "Copyright approach"],
  ["limitations", "Known limitations"],
  ["report", "Report an error or propose a change"],
  ["disclaimer", "Not legal advice"],
] as const;

/** The dataset before adjudication, as recorded in the decision log of 19 December 2026. */
const BEFORE_ADJUDICATION = {
  mappings: 931,
  equivalent: 107,
  broader: 10,
  narrower: 215,
  partial: 442,
  related: 157,
  high: 389,
  disputed: 168,
} as const;

/** Themes that no canonical control covers, as listed in the project's open questions. */
const CONTROL_GAPS: { theme: string; raised: string }[] = [
  {
    theme: "Environmental impact and sustainability",
    raised: "NIST AI RMF MEASURE 2.12, NIST AI 600-1, AI Verify, the IMDA generative AI framework, and the MindForge taxonomy",
  },
  {
    theme: "AI strategy and the case for using AI at all",
    raised: "HKMA (board-approved AI strategy), NIST AI RMF MAP 1.3 and MAP 3.1, Veritas G7, and AI Verify",
  },
  { theme: "Model, system, and feature selection", raised: "MAS AIRG para 5.12 to 5.13" },
  { theme: "Phased rollout and pilots outside agentic AI", raised: "MAS AIRG and MindForge C13" },
  { theme: "Customer opt-out from AI", raised: "HKMA and the IMDA Model Framework" },
  {
    theme: "External registration, conformity assessment, and disclosure to authorities",
    raised: "EU AI Act Arts. 16, 43, and 49, and the IMDA generative AI framework",
  },
  { theme: "Workforce diversity and the composition of governance teams", raised: "NIST AI RMF GOVERN 3.1 and MindForge C16" },
  { theme: "Concern reporting, whistleblowing, and vulnerability disclosure", raised: "ISO/IEC 42001 A.3.3 and AI Verify" },
  {
    theme: "Management system mechanics",
    raised: "ISO/IEC 42001 context, scope, objectives, communication, and document control",
  },
  { theme: "Parity of ethical standards between AI and human decisions", raised: "FEAT P6" },
  { theme: "Group frameworks and local accountability", raised: "MAS AIRG para 3.6" },
  {
    theme: "Stakeholder engagement beyond individual recourse, consumer education, and financial inclusion",
    raised: "NIST AI RMF and HKMA",
  },
  {
    theme: "Loss of staff skills as agents take over tasks, and AI overseeing AI",
    raised: "The IMDA agentic AI framework and HKMA",
  },
];

/** Sources the drafting and review agents flagged to check again. */
const SOURCES_TO_RECHECK: { source: string; note: string }[] = [
  {
    source: "ISO/IEC 42001",
    note: "The ISO site blocked automated access. Annex A identifiers and titles were confirmed through secondary summaries, and clause titles through the published table of contents. No control text was read, so no ISO mapping has high confidence.",
  },
  {
    source: "NIST AI RMF",
    note: "A draft successor, SI RMF 2.0, was released on 9 December 2026, with comments due on 8 February 2027. Some subcategories are reworded in the draft. The mappings stay on version 1.0 and will need revisiting if 2.0 is finalised.",
  },
  {
    source: "HKMA",
    note: "The HKMA document repository still labels the 2019 High-level Principles as current, although the guidance of 15 October 2026 says it supersedes them. A discussion paper is open for responses until 1 February 2027.",
  },
  { source: "IMDA agentic AI framework", note: "Version 1.5 still invites feedback, so a later version is possible." },
  {
    source: "EU AI Act",
    note: "Per-article deep links could not be loaded on EUR-Lex itself, and were checked against the same text on the Publications Office site.",
  },
  {
    source: "Veritas Toolkit",
    note: "On 19 December 2026 the toolkit's GitHub organisation stated that its source repositories are no longer public and are not maintained, with releases still on PyPI. The MAS Veritas page still links to it.",
  },
  {
    source: "IMDA testing guidance for agentic systems",
    note: "IMDA published a Starter Kit for Testing Agentic Systems for Safety and Reliability (version 1.0) on 14 October 2026. It is not in scope and is not mapped.",
  },
  {
    source: "ISO/IEC 42001, European adoption",
    note: "EN ISO/IEC 42001:2026 was confirmed on the BSI site on 19 December 2026, with no technical differences from the 2023 edition.",
  },
];

const n = (value: number) => value.toLocaleString("en-GB");

function Rule({ id, title, children, why }: { id: string; title: string; children: ReactNode; why?: ReactNode }) {
  return (
    <li id={id} className="scroll-mt-24">
      <p>
        <strong>{title}</strong> {children}
      </p>
      {why ? (
        <div className="mt-2">
          <More summary="Why, and what it changed">{why}</More>
        </div>
      ) : null}
    </li>
  );
}

export default function MethodologyPage() {
  const cw = getCrosswalk();
  const rec = readReviewRecord();
  const count = <T,>(items: readonly T[], test: (x: T) => boolean) => items.filter(test).length;
  const fwCount = cw.frameworks.length;
  const pairwise = (fwCount * (fwCount - 1)) / 2;
  const nist600Reqs = count(cw.requirements, (r) => r.framework_id === "nist-ai-600-1");
  const nist600Maps = cw.mappings.filter((m) => m.framework_id === "nist-ai-600-1");
  const nist600AllRelated = nist600Maps.length > 0 && nist600Maps.every((m) => m.relationship === "related");
  const isoHigh = count(cw.mappings, (m) => m.framework_id === "iso-42001" && m.confidence === "high");
  const hasIso = cw.frameworks.some((f) => f.id === "iso-42001");
  const notPrimary = count(cw.requirements, (r) => r.verification !== "primary");
  const disputedNow = count(cw.mappings, (m) => m.review_status === "disputed");
  const agreedNow = count(cw.mappings, (m) => m.review_status === "agreed");
  const fwName = new Map(cw.frameworks.map((f) => [f.id, f.short_name]));
  const issuesUrl = `${REPO_URL}/issues`;

  return (
    <>
      <PageHeader
        title="Methodology"
        intro="How the crosswalk was built, reviewed, and adjudicated, what each label means, how the figures are computed, what the dataset cannot tell you, and how to report an error."
      />

      <PageBody className={referenceGridClass}>
        <OnThisPage items={CONTENTS} />

        <div className="min-w-0 max-w-3xl">
          <Section id="in-short" title="In short">
            <InShort>
              <li>
                Every framework requirement is mapped to one shared library of {cw.controls.length} canonical controls, and
                frameworks are compared through that library, not directly with each other.
              </li>
              <li>
                Each mapping has a relationship type, a one-sentence rationale, a confidence level, and a source. Equivalent,
                broader, narrower, and partial mappings count as coverage. Related mappings do not.
              </li>
              <li>
                AI agents drafted the mappings, separate AI reviewers challenged them, and a third AI agent decided every
                dispute under written rules
                {rec ? `, ${n(rec.decided)} decisions in all` : ""}. No human has yet checked those decisions one by one.
              </li>
              <li>
                The figures are indicative. Coverage of a control is not compliance, and nothing here is legal advice.
              </li>
              <li>
                If you find an error,{" "}
                <a href="#report" className="link">
                  report it
                </a>
                .
              </li>
            </InShort>
          </Section>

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
                drafted the list of requirements from the publisher&apos;s own documents, with web verification of the current
                version, the status (final, consultation, or superseded), and the official URL. Each framework records its
                source URL and the date it was retrieved. Where a framework had been renamed, replaced, or amended, the
                current version is used and the change is recorded in the framework&apos;s change notes.
              </li>
              <li>
                <strong>Mappings were drafted against the control library.</strong> Each requirement was mapped to every
                canonical control it materially touches, usually one to three. Every mapping carries a relationship type, a
                one-sentence rationale, a confidence level, a mapping origin, and a source link. A requirement with no
                suitable control is listed as unmapped, with a reason. The full standard is under{" "}
                <a href="#drafting" className="link">
                  drafting standard
                </a>
                .
              </li>
              <li>
                <strong>Independent AI reviewers challenged the mappings.</strong> Separate AI reviewers that did not
                draft the mappings challenged the relationship type and the confidence level of each one. They saw only the
                rationale stored with each mapping, not the drafters&apos; wider reasoning.
              </li>
              <li>
                <strong>Disagreements are logged, not resolved silently.</strong> Every disagreement is recorded in{" "}
                <span className="font-mono text-sm">review/disputed.md</span> in the repository, together with the decision
                taken on it and the reason. The maintainer, Guang Yi Chua, delegated adjudication to a third AI agent that
                had neither drafted nor reviewed any mapping. No human has yet checked those decisions one by one, and each
                can be overturned. The rules they apply are set out under{" "}
                <a href="#mapping-rules" className="link">
                  rules for applying the tests
                </a>
                , and the outcome under{" "}
                <a href="#adjudication" className="link">
                  how disputes were adjudicated
                </a>
                .
              </li>
              <li>
                <strong>The dataset is validated automatically.</strong> A validation script checks every file against its
                JSON Schema, checks for orphan and duplicate identifiers, and confirms that every mapping has a rationale and
                a source with a retrieval date. It runs on every change.
              </li>
            </ol>
            <p>
              The data shown here is as of <time dateTime={cw.data_as_of}>{formatDate(cw.data_as_of)}</time>, the latest
              retrieval date across all frameworks.
            </p>
          </Section>

          <Section id="relationships" title="Relationship types">
            <p>Read each type as &quot;the requirement is ... the canonical control&quot;.</p>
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
            <p>
              A requirement is mapped to every canonical control it materially touches, usually one to three, and weak
              related links are not added for padding. Five rules govern how the tests are applied, set out in the next
              section.
            </p>
          </Section>

          <Section id="mapping-rules" title="Rules for applying the tests" testId="mapping-rules">
            <p>
              These rules were set in adjudication on 19 December 2026. Most disputes between drafters and reviewers came
              from the two applying different unwritten rules, not from disagreement about the source, so the rules were
              settled first and the individual decisions followed from them. Each decision in the adjudication record names
              the rules it applies.
            </p>
            <ol className="space-y-4">
              <Rule
                id="rule-m1"
                title="M1. Judge one topic at a time."
                why={
                  <p>
                    Mappings are many to many. A requirement that bundles three obligations has three mappings, and each
                    should say how well that requirement covers that control. Compared whole with one control, almost every
                    mapping would become partial, and the gap analysis could not tell a requirement that asks for less than
                    the control from one that asks for something different. Partial and narrower both count as half for
                    coverage, so the coverage figures did not move when mappings were retyped under this rule, but the gap
                    analysis became more precise.
                  </p>
                }
              >
                A mapping is judged on the part of the requirement that addresses the control&apos;s topic, not on the
                requirement as a whole. What else the requirement asks is carried by its other mappings. A requirement that
                asks for less than the control on that topic, and adds nothing on it, is narrower. Partial is used only where
                the requirement adds something on the same topic that the control lacks.
              </Rule>
              <Rule
                id="rule-m2"
                title="M2. Parents and children."
                why={
                  <p>
                    Judging a parent on its children&apos;s text counts the same evidence twice and inflates coverage at the
                    parent level. MindForge Considerations 10, 15, and 17 each have a single Practice that restates the
                    Consideration, so those Practices are folded into the parent.
                  </p>
                }
              >
                Where a framework has parent and child requirements, such as a MindForge Consideration and its Practices, the
                parent is judged on its own statement and the children carry their own mappings. Where the children are not
                modelled separately, their text is folded into the parent and the framework&apos;s notes say so.
              </Rule>
              <Rule
                id="rule-m3"
                title="M3. Risk descriptions."
                why={
                  <>
                    <p>
                      The relationship types compare two obligations, and a risk description is not an obligation. The
                      OWASP Top 10 differs from the NIST generative AI profile here: each OWASP entry has its own prevention
                      and mitigation text written as instructions, so OWASP mappings keep stronger types where a mitigation
                      is explicit, while the NIST profile keeps its suggested actions in a separate, optional section.
                    </p>
                    <p>
                      {nist600AllRelated
                        ? `As a result, all ${n(nist600Maps.length)} mappings from NIST AI 600-1, which is modelled here as its ${n(nist600Reqs)} risks, are related, and the profile shows no coverage. That follows from how the profile is modelled, not from a judgement that it lacks content. Modelling its risks as a risk taxonomy, or its more than 200 suggested actions as requirements, would be the better long-term answer, and has not been done.`
                        : "This is why a framework modelled as a list of risks can show related mappings only, and no coverage."}
                    </p>
                  </>
                }
              >
                A text that describes a risk and prescribes nothing is related to the controls that mitigate it. A stronger
                type needs text, in the entry being modelled, that calls for the mitigation. Optional suggested actions
                elsewhere in the document do not count.
              </Rule>
              <Rule
                id="rule-m4"
                title="M4. Limited population."
                why={
                  <p>
                    Meeting an article that applies to high-risk systems only does not meet a control that applies to all AI,
                    so equivalent fails its own test. The limit of the rule: EU AI Act Article 86 stays partial, because it
                    requires an explanation of the AI system&apos;s role in the decision procedure, which the control does not
                    name.
                  </p>
                }
              >
                Where the content matches the control but applies only to some systems or firms, for example high-risk
                systems only, the type is narrower. If the requirement also adds something the control lacks, it is partial.
              </Rule>
              <Rule
                id="rule-m5"
                title="M5. Graded wording."
                why={
                  <p>
                    Most of the frameworks in scope are guidance, and almost all of their text is graded. A rule that
                    downgraded every &quot;should consider&quot; would erase the difference between supervisory guidelines and
                    a discussion paper. The useful line is between text that expects something of the institution and text
                    that merely names an option.
                  </p>
                }
              >
                Whether a framework is binding is recorded in its nature and its summary, not in the relationship type. An
                expectation in graded words (&quot;should consider&quot;, &quot;where relevant&quot;, &quot;as
                appropriate&quot;) is still a call, and is usually narrower. A measure that is only mentioned as an optional
                means or an example (&quot;may be supported by&quot;, &quot;can be used&quot;, &quot;such as&quot;) is
                related. An equivalent or broader mapping that rests on qualified text is at most medium confidence.
              </Rule>
              <Rule id="rule-confidence" title="Confidence.">
                High confidence is allowed only on a requirement that was checked against the primary source. The validator
                enforces this.
              </Rule>
            </ol>
            <p>
              Three principles decided the close calls: prefer the weaker claim when the text is silent, because a
              crosswalk that overstates equivalence can lead a reader to skip work; apply one rule everywhere; and change the
              data only through a recorded decision that keeps the evidence.
            </p>
          </Section>

          <Section id="drafting" title="Drafting standard" testId="drafting">
            <p>Everyone who drafts or reviews framework files and mappings, person or AI agent, works to this standard.</p>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>Verify before writing.</strong> For each framework, check on the publisher&apos;s own site the
                current version, the status, the official URL, and whether it has been renamed, replaced, or amended. Record
                the source and the date it was checked. Prefer primary sources.
              </li>
              <li>
                <strong>Record verification honestly.</strong> Each requirement is marked primary, secondary, or unverified
                (see{" "}
                <a href="#verification" className="link">
                  verification levels
                </a>
                ). Clause, paragraph, and article numbers are never invented: an unchecked requirement is marked unverified
                rather than given a guessed number.
              </li>
              <li>
                <strong>Granularity.</strong> Requirements are set at the level a practitioner would cite: a principle, a
                numbered paragraph group, an article, a subcategory, or an Annex control, each carrying one main obligation
                where possible. Definitions, scope statements, and purely procedural sections can be left out, or listed as
                unmapped with a reason
                {cw.unmapped.length > 0 ? ` (${plural(cw.unmapped.length, "requirement")} in this release)` : ""}.
              </li>
              <li>
                <strong>Requirement ids.</strong> An id is the framework id, a colon, and a slug of the reference, for example{" "}
                <Code>eu-ai-act:art-14</Code>. In an id, a hyphen joins the two ends of an unbroken range, and an underscore
                joins items that are not contiguous: <Code>mas-airg:4.10_4.12-4.13</Code> covers paragraphs 4.10, 4.12, and
                4.13, and not 4.11.
              </li>
              <li>
                <strong>Rationale.</strong> One sentence, 20 to 400 characters, that says why the relationship type fits. It
                names the specific overlap or difference and does not just restate the two titles.
              </li>
              <li>
                <strong>Own words.</strong> Every summary is a paraphrase that quotes at most a short phrase (see{" "}
                <a href="#copyright" className="link">
                  copyright approach
                </a>
                ). No employer or client information, and synthetic examples only.
              </li>
              <li>
                <strong>The control library is fixed while mapping.</strong> A requirement with no good home is mapped as
                related or listed as unmapped, and the gap is reported, so that the library changes only by a separate
                decision.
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
            <p>
              Only a mapping on a requirement checked against the primary source can have high confidence, so a mapping on
              a secondary or unverified requirement is at most medium.
            </p>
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
            <p>
              Disputed mappings still count in the coverage and gap figures, as drafted, until a decision is recorded.
              Official and analyst mappings count in the same way.
            </p>
            <p data-testid="review-now">
              In this release, {n(agreedNow)} of {n(cw.mappings.length)} mappings are agreed and {n(disputedNow)}{" "}
              {disputedNow === 1 ? "is" : "are"} disputed.
            </p>
          </Section>


          <Section id="adjudication" title="How disputes were adjudicated" testId="adjudication">
            <p>
              The work was split between three roles, all of them AI agents: drafters; reviewers, who did not draft and saw
              only the stored rationale; and an adjudicator, who had neither drafted nor reviewed any mapping and acted
              under a delegation from the maintainer given on 19 December 2026. The adjudicator read every dispute, the
              reviewer&apos;s reason, the drafter&apos;s rationale, and the control text, and checked the source text where a
              decision turned on a fact.
            </p>
            {rec ? (
              <>
                <div className="rounded-lg border border-line p-4" data-testid="adjudication-facts">
                  <FactList
                    facts={[
                      { label: "Items reviewed", value: n(rec.reviewed) },
                      { label: "Disputed by a reviewer", value: n(rec.disputed) },
                      { label: "Contradictions with official mappings", value: n(rec.contradictions) },
                      { label: "Decisions recorded", value: n(rec.decided) },
                      { label: "Mappings added", value: n(rec.added) },
                    ]}
                  />
                </div>
                <p>
                  The items reviewed are mappings to controls, links between frameworks, and risk to control mappings.
                  Separately, the reviewers logged {n(rec.contradictions)} places where an analyst mapping contradicts a
                  mapping the framework&apos;s own authors published. That makes {n(rec.entries)} entries in the dispute log,
                  and every one has a recorded decision with its reason.
                </p>
                <DefTable
                  caption="Outcome of each entry in the dispute log"
                  head={["Outcome", "Entries"]}
                  minWidth="22rem"
                  numeric={[1]}
                  testId="adjudication-outcomes"
                  rows={[
                    { key: "accept", cells: ["Reviewer's proposal accepted", n(rec.outcomes.accept_reviewer)] },
                    { key: "keep", cells: ["Kept as drafted", n(rec.outcomes.keep_as_drafted)] },
                    {
                      key: "other",
                      cells: ["Decided differently from both drafter and reviewer", n(rec.outcomes.other)],
                    },
                    {
                      key: "contradictions",
                      cells: ["Contradictions with official mappings, decided one by one", n(rec.outcomes.contradictions)],
                    },
                    {
                      key: "total",
                      cells: [
                        <strong key="t">Total</strong>,
                        <strong key="n">
                          {n(
                            rec.outcomes.accept_reviewer +
                              rec.outcomes.keep_as_drafted +
                              rec.outcomes.other +
                              rec.outcomes.contradictions,
                          )}
                        </strong>,
                      ],
                    },
                  ]}
                />
                <ul className="list-disc space-y-2 pl-6">
                  <li>
                    <strong>Why the acceptance rate is high.</strong> Of the {n(rec.mapping_disputes)} disputes about
                    mappings, most moved to a weaker or more precise claim, {n(rec.removed)} removed a mapping, and{" "}
                    {n(rec.outcomes.keep_as_drafted)} was kept as drafted. The reviewers cited the source text for each.
                    Proposals to move to a stronger claim were accepted only where the reviewer pointed to explicit text.
                  </li>
                  <li>
                    <strong>Rationales.</strong> {n(rec.rationales_rewritten)} rationales were rewritten where the old sentence
                    argued for the superseded type. The drafter&apos;s rationale is kept in the record.
                  </li>
                  <li>
                    <strong>Mappings added.</strong> The reviewers proposed {n(rec.added)} mappings that the drafters had
                    missed, and all were accepted because each cites specific text. The rationale stored with each is the
                    adjudicator&apos;s, and no third party has checked them.
                  </li>
                  <li>
                    <strong>Consistency.</strong> {n(rec.retyped_for_consistency)} mappings that the reviewer had agreed were
                    retyped to follow rule M1, as the reviewer had noted they should be once the rule was settled.
                  </li>
                </ul>
                <More summary="Disputes by framework" testId="adjudication-by-framework">
                  <DefTable
                    caption="Review and adjudication by framework"
                    head={["Framework", "Reviewed", "Disputed", "Contradictions", "Decided", "Missing mappings proposed"]}
                    minWidth="40rem"
                    numeric={[1, 2, 3, 4, 5]}
                    rows={[
                      ...rec.by_framework.map((f) => ({
                        key: f.framework_id,
                        cells: [
                          fwName.get(f.framework_id) ?? f.framework_id,
                          n(f.reviewed),
                          n(f.disputed),
                          n(f.contradictions),
                          n(f.decided),
                          n(f.missing_proposed),
                        ],
                      })),
                      {
                        key: "total",
                        cells: [
                          <strong key="t">Total</strong>,
                          <strong key="a">{n(rec.reviewed)}</strong>,
                          <strong key="b">{n(rec.disputed)}</strong>,
                          <strong key="c">{n(rec.contradictions)}</strong>,
                          <strong key="d">{n(rec.decided)}</strong>,
                          <strong key="e">{n(rec.by_framework.reduce((k, f) => k + f.missing_proposed, 0))}</strong>,
                        ],
                      },
                    ]}
                  />
                </More>
              </>
            ) : null}
            <More summary="Effect on the dataset" testId="adjudication-effect">
              <DefTable
                caption="Mappings before adjudication and in this release"
                head={["", "Before adjudication", "This release"]}
                minWidth="24rem"
                numeric={[1, 2]}
                rows={[
                  { key: "mappings", cells: ["Mappings", n(BEFORE_ADJUDICATION.mappings), n(cw.mappings.length)] },
                  ...(["equivalent", "broader", "narrower", "partial", "related"] as const).map((r) => ({
                    key: r,
                    cells: [
                      <RelationshipBadge key="b" relationship={r} />,
                      n(BEFORE_ADJUDICATION[r]),
                      n(count(cw.mappings, (m) => m.relationship === r)),
                    ],
                  })),
                  {
                    key: "high",
                    cells: [
                      <ConfidenceBadge key="b" confidence="high" />,
                      n(BEFORE_ADJUDICATION.high),
                      n(count(cw.mappings, (m) => m.confidence === "high")),
                    ],
                  },
                  {
                    key: "disputed",
                    cells: [<ReviewBadge key="b" status="disputed" />, n(BEFORE_ADJUDICATION.disputed), n(disputedNow)],
                  },
                ]}
              />
              <p className="text-sm">
                The first column is from the decision log. The second is computed from the data on this site, so it will
                move as the data changes. At the time of adjudication, weighted coverage fell by between zero and five
                percentage points for 12 of the 14 frameworks, rose by one point for MindForge because of the added mappings,
                and fell from 9 to 0 for NIST AI 600-1 under rule M3.
              </p>
            </More>
            <More summary="Decisions about MindForge's own published mappings">
              <ul className="list-disc space-y-2 pl-6">
                <li>
                  <strong>Analyst mappings that differ from MindForge&apos;s table.</strong> MindForge publishes its own
                  mapping to the FEAT principles and the MAS guidelines. Those links are imported as printed and never
                  altered. Analyst mappings follow the text of each Consideration and Practice, and where the two differ the
                  difference stays visible. No analyst mapping was added only to make the two agree, because seeing where an
                  independent reading departs from the publisher&apos;s own table is the point of holding both.
                </li>
                <li>
                  <strong>A possible row misalignment in the source.</strong> A reviewer observed that the table twice credits
                  a FEAT principle to the Consideration just before the one whose Practice text matches it. This cannot be
                  confirmed from the document, so the table is imported as printed and the two links carry a note labelled as
                  an analyst observation.
                </li>
                <li>
                  <strong>Precision of imported links.</strong> MindForge links to whole sections of the MAS guidelines. Each
                  link now records whether the source cites a requirement, a section, or a whole framework, so that a link to
                  a section is not read as many paragraph-level links that the publisher never made.
                </li>
              </ul>
            </More>
            <p>
              No human has checked the decisions one by one. Each decision is kept in the repository with what was drafted,
              what the reviewer proposed, what is in the data now, and the reason, and any of them can be changed by editing
              that record and rerunning one script. A dispute is never resolved by editing the data alone.
            </p>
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


          <Section id="design-decisions" title="Design decisions" testId="design-decisions">
            <p>
              What was decided about the shape of the project, and why, as recorded on 19 December 2026. These are factual
              records of the build, written by the AI adjudicator. They are not the maintainer&apos;s opinions.
            </p>
            <dl className="space-y-4">
              <div>
                <dt className="font-semibold">A canonical control library instead of pairwise mappings</dt>
                <dd className="mt-1">
                  Every framework is mapped to one library of {cw.controls.length} controls in {cw.domains.length} domains,
                  and frameworks are compared through it. With {fwCount} frameworks, pairwise mapping would need{" "}
                  {n(pairwise)} separate crosswalks, and each new framework would add one per existing framework. The hub
                  design needs one mapping file per framework, and gives a consuming application a stable list of controls to
                  key on. The cost is that every comparison between two frameworks passes through two judgement calls, which
                  is why the gap analysis is labelled indicative.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">How the controls and domains were chosen</dt>
                <dd className="mt-1">
                  The library was drafted before any mapping. No control has been added, changed, or removed since, including
                  in adjudication, because the library is a contract with a consuming application. The themes that had no
                  good home are listed under{" "}
                  <a href="#open-questions" className="link">
                    what remains open
                  </a>
                  .
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Relationship types and confidence levels</dt>
                <dd className="mt-1">
                  Five relationship types, each with a test, and three confidence levels. Adjudication added five rules for
                  applying the tests and restricted high confidence to requirements checked against the primary source.
                  Where the text is silent, the weaker claim is preferred.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Requirement granularity</dt>
                <dd className="mt-1">
                  Requirements are set at the level a practitioner would cite, and each framework&apos;s notes say what that
                  level is. MindForge Considerations and Practices are both modelled, with the parent judged on its own
                  statement.
                  {nist600Reqs > 0
                    ? ` NIST AI 600-1 is modelled as its ${n(nist600Reqs)} risks, which is why all of its mappings are related and it shows no coverage.`
                    : ""}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">AI agents for drafting and review, and how disputes are decided</dt>
                <dd className="mt-1">
                  Three separate roles, all AI agents: drafters, reviewers that saw only the stored rationale, and an
                  adjudicator that did neither.
                  {rec
                    ? ` The reviewers disputed ${n(rec.disputed)} of ${n(rec.reviewed)} items and logged ${n(rec.contradictions)} contradictions with official mappings. The adjudicator accepted the reviewer on ${n(rec.outcomes.accept_reviewer)} entries, kept ${n(rec.outcomes.keep_as_drafted)} as drafted, decided ${n(rec.outcomes.other)} differently from both, decided the ${n(rec.outcomes.contradictions)} contradictions one by one, and added ${n(rec.added)} mappings the reviewers had proposed.`
                    : ""}{" "}
                  Every decision is recorded with its reason and can be overturned.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Paywalled and copyrighted sources</dt>
                <dd className="mt-1">
                  All summaries are paraphrased and link to the source. For ISO/IEC 42001 the data holds only clause and
                  control identifiers, short titles, and one-line summaries written for this project, and the validator
                  enforces the length limit.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">What was left out</dt>
                <dd className="mt-1">
                  See{" "}
                  <a href="#scope" className="link">
                    what is out of scope
                  </a>
                  .
                </dd>
              </div>
            </dl>
          </Section>

          <Section id="scope" title="What is out of scope" testId="scope">
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>Frameworks other than the {fwCount} listed</strong> on the{" "}
                <Link href="/frameworks/" className="link">
                  frameworks page
                </Link>
                . For example, IMDA&apos;s Starter Kit for Testing Agentic Systems (October 2026) is not mapped.
              </li>
              <li>
                <strong>The suggested actions of NIST AI 600-1.</strong> The profile is modelled as its risks. Its optional
                suggested actions sit in a separate section and are not modelled.
              </li>
              <li>
                <strong>Preliminary papers</strong> that state they create no requirements.
              </li>
              <li>
                <strong>Definitions, scope statements, and purely procedural sections</strong> of a framework, which are left
                out or listed as unmapped with a reason.
              </li>
              <li>
                <strong>Themes with no canonical control.</strong> {CONTROL_GAPS.length} themes raised by the frameworks have
                no control of their own, listed under{" "}
                <a href="#open-questions" className="link">
                  what remains open
                </a>
                .
              </li>
              <li>
                <strong>Advice and assurance.</strong> Nothing here is legal advice, and coverage of a control is not
                compliance. The dataset does not assess any firm&apos;s implementation.
              </li>
            </ul>
          </Section>

          <Section id="open-questions" title="What remains open" testId="open-questions">
            <p>
              The drafting and review agents raised nine cross-cutting questions. The first eight, on how to apply the tests
              and how to treat MindForge&apos;s own published mappings, were decided in adjudication and are described above.
              The ninth recorded a fact: the MindForge handbooks predate the final MAS Guidelines of 7 October 2026 and still
              call them proposed, so links point to the final section numbers and keep the consultation reference as a note.
              What is still open:
            </p>
            <SubHeading id="control-gaps">Gaps in the control library</SubHeading>
            <p>
              Requirements on {CONTROL_GAPS.length} themes had no good home in the control library. No control was added,
              because the library is a shared contract. Two themes are the strongest candidates for a later version, because
              several of the Singapore core 5 frameworks raise them: environmental impact and sustainability, and AI strategy and the
              case for using AI at all. A use-case-level check against the firm&apos;s own values (FEAT Principle 5) is a
              third.
            </p>
            <More summary={`All ${CONTROL_GAPS.length} themes, and where they were raised`} testId="control-gaps">
              <DefTable
                caption="Themes with no canonical control"
                head={["Theme", "Raised by"]}
                minWidth="30rem"
                rows={CONTROL_GAPS.map((g) => ({ key: g.theme, cells: [g.theme, g.raised] }))}
              />
            </More>
            <SubHeading id="not-yet-checked">Checks not yet made</SubHeading>
            <ul className="list-disc space-y-2 pl-6">
              <li>No human has checked the adjudication decisions one by one.</li>
              <li>
                The {rec ? n(rec.added) : ""} mappings added in adjudication rest on the agreement of the reviewer and the
                adjudicator. No third party has checked them.
              </li>
              <li>
                {notPrimary > 0
                  ? `${n(notPrimary)} of ${n(cw.requirements.length)} requirements were checked against secondary sources only, or not checked, and so cannot carry high confidence.`
                  : "Every requirement in this release was checked against its primary source."}
              </li>
            </ul>
            <SubHeading id="sources-to-recheck">Sources to recheck</SubHeading>
            <p>
              All {fwCount} frameworks were rechecked against their live sources on 19 December 2026, and none had been
              superseded, withdrawn, or re-versioned since they were first retrieved. These points remain to watch:
            </p>
            <More summary={`${SOURCES_TO_RECHECK.length} sources to watch`} testId="sources-to-recheck">
              <dl className="space-y-3">
                {SOURCES_TO_RECHECK.map((s) => (
                  <div key={s.source}>
                    <dt className="font-semibold">{s.source}</dt>
                    <dd className="mt-0.5">{s.note}</dd>
                  </div>
                ))}
              </dl>
              {hasIso ? (
                <p className="text-sm text-muted">
                  In this release, {n(isoHigh)} ISO/IEC 42001 {isoHigh === 1 ? "mapping has" : "mappings have"} high
                  confidence.
                </p>
              ) : null}
            </More>
          </Section>

          <Section id="copyright" title="Copyright approach">
            <ul className="list-disc space-y-2 pl-6">
              <li>
                Requirement summaries are paraphrased in our own words, with a link to the source. At most a short phrase is
                quoted. Source text is not copied in bulk.
              </li>
              <li>
                ISO/IEC 42001 is a paywalled standard. For it, the dataset holds only clause and control identifiers, short
                titles, and our own one-line summaries of at most 200 characters, a limit the validator enforces.
                Frameworks treated this way are marked &quot;identifiers and titles only&quot; on their page.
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
                <strong>The review and adjudication were done by AI agents.</strong> No human has yet checked the
                adjudication decisions one by one. See{" "}
                <a href="#open-questions" className="link">
                  what remains open
                </a>
                .
              </li>
              <li>
                <strong>Examples are synthetic.</strong> The evidence examples are illustrative and do not describe any real
                organisation.
              </li>
            </ul>
          </Section>


          <Section id="report" title="Report an error or propose a change" testId="report">
            <p>
              Corrections are welcome, especially from practitioners who work with these frameworks. The project is run in
              the open on GitHub, and that is where to raise anything you find.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={`${issuesUrl}/new`}
                rel="noopener noreferrer"
                className={primaryButtonClass}
                data-testid="report-issue-link"
              >
                Open an issue
                <span aria-hidden="true"> ↗</span>
                <span className="sr-only"> (external site)</span>
              </a>
              <a href={issuesUrl} rel="noopener noreferrer" className={secondaryButtonClass}>
                See existing issues
                <span aria-hidden="true"> ↗</span>
                <span className="sr-only"> (external site)</span>
              </a>
            </div>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>Challenge a mapping.</strong> Name the requirement id and the control id, say which relationship
                type or confidence level you would assign, and cite the source text that supports it. Both ids are shown on
                the{" "}
                <Link href="/frameworks/" className="link">
                  framework pages
                </Link>{" "}
                and the{" "}
                <Link href="/controls/" className="link">
                  control pages
                </Link>
                .
              </li>
              <li>
                <strong>Report a stale framework.</strong> If a framework has been updated, finalised, or superseded, give
                the official link.
              </li>
              <li>
                <strong>Propose a change to the data.</strong> Changes can be made by pull request against the data files,
                following the{" "}
                <a href="#drafting" className="link">
                  drafting standard
                </a>{" "}
                above, with your reasoning. Keep summaries in your own words and never paste source text in bulk.
              </li>
              <li>
                <strong>Canonical controls.</strong> Control ids are stable and other projects depend on the library, so
                propose a new or changed control in an issue first.
              </li>
            </ul>
            <p>
              A dispute is settled only by a recorded decision with its reason, never by editing the data alone. Please
              include no employer, client, or confidential information in an issue: use synthetic examples only.
            </p>
            <p className="text-sm text-muted">
              Instructions for running the project locally are in the{" "}
              <ExternalLink href={REPO_URL}>repository</ExternalLink>.
            </p>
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
