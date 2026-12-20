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
import { Disclosure, FactList, PageBody, PageHeader } from "@/components/ui";
import { Code, DefTable, InShort, OnThisPage, Section, SubHeading, referenceGridClass } from "@/components/reference/ui";
import { readReviewRecord } from "@/components/reference/records";
import { plural } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "How AI agents drafted, reviewed, and adjudicated the crosswalk mappings, the known limitations, how coverage and the gap analysis are computed, and what every label means.",
};

const CONTENTS = [
  ["in-short", "In short"],
  ["limitations", "Known limitations"],
  ["disclaimer", "Not legal advice"],
  ["how", "How the mappings were made"],
  ["coverage", "How coverage is computed"],
  ["gap-analysis", "How the gap analysis is computed"],
  ["label-definitions", "Label definitions"],
  ["process", "Process detail"],
  ["report", "Report an error"],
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
    note: "The ISO site blocked automated access. The project confirmed the Annex A identifiers and titles through secondary summaries, and the clause titles through the published table of contents. No agent read the control text, so no ISO mapping has high confidence.",
  },
  {
    source: "NIST AI RMF",
    note: "On 9 December 2026 NIST released a draft successor, the Super Intelligence Risk Management Framework 2.0 (SI RMF 2.0), with comments due on 8 February 2027. The draft rewords some subcategories. The mappings stay on version 1.0 and need revisiting if 2.0 becomes final.",
  },
  {
    source: "HKMA",
    note: "The HKMA document repository still labels the 2019 High-level Principles as current, although the guidance of 15 October 2026 says it supersedes them. A discussion paper is open for responses until 1 February 2027.",
  },
  { source: "IMDA agentic AI framework", note: "Version 1.5 still invites feedback, so a later version is possible." },
  {
    source: "EU AI Act",
    note: "EUR-Lex itself would not load the per-article deep links, so the project checked them against the same text on the Publications Office site.",
  },
  {
    source: "Veritas Toolkit",
    note: "On 19 December 2026 the toolkit's GitHub organisation stated that its source repositories are no longer public or maintained, with releases still on PyPI. The MAS Veritas page still links to it.",
  },
  {
    source: "IMDA testing guidance for agentic systems",
    note: "IMDA published a Starter Kit for Testing Agentic Systems for Safety and Reliability (version 1.0) on 14 October 2026. The crosswalk does not cover or map it.",
  },
  {
    source: "ISO/IEC 42001, European adoption",
    note: "The project confirmed EN ISO/IEC 42001:2026 on the BSI site on 19 December 2026. It has no technical differences from the 2023 edition.",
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
        <Disclosure title="Why, and what it changed" className="mt-2">
          <div className="prose-block">{why}</div>
        </Disclosure>
      ) : null}
    </li>
  );
}

/** One collapsed block of a section: closed by default, opened by a link to its id. */
function Block({ id, title, count, testId, children }: { id: string; title: string; count?: number; testId?: string; children: ReactNode }) {
  return (
    <Disclosure id={id} title={title} count={count} level={3} variant="plain" testId={testId}>
      <div className="prose-block">{children}</div>
    </Disclosure>
  );
}

export default function MethodologyPage() {
  const cw = getCrosswalk();
  const rec = readReviewRecord();
  const count = <T,>(items: readonly T[], test: (x: T) => boolean) => items.filter(test).length;
  const fwCount = cw.frameworks.length;
  const pairwise = (fwCount * (fwCount - 1)) / 2;
  const reqCount = cw.requirements.length;
  const unmapped = cw.unmapped.length;
  const nist600Reqs = count(cw.requirements, (r) => r.framework_id === "nist-ai-600-1");
  const nist600Maps = cw.mappings.filter((m) => m.framework_id === "nist-ai-600-1");
  const nist600AllRelated = nist600Maps.length > 0 && nist600Maps.every((m) => m.relationship === "related");
  const isoHigh = count(cw.mappings, (m) => m.framework_id === "iso-42001" && m.confidence === "high");
  const hasIso = cw.frameworks.some((f) => f.id === "iso-42001");
  const notPrimary = count(cw.requirements, (r) => r.verification !== "primary");
  const disputedNow = count(cw.mappings, (m) => m.review_status === "disputed");
  const agreedNow = count(cw.mappings, (m) => m.review_status === "agreed");
  const fwName = new Map(cw.frameworks.map((f) => [f.id, f.short_name]));

  return (
    <>
      <PageHeader
        title="Methodology"
        intro="How AI agents drafted, reviewed, and adjudicated the mappings, how the crosswalk computes each figure, and what the data cannot tell you."
      />

      <PageBody className={referenceGridClass}>
        <OnThisPage items={CONTENTS} />

        <div className="min-w-0 max-w-3xl">
          {/* ------------------------------------------------------------ In short */}
          <Section id="in-short" title="In short">
            <InShort>
              <li>
                The project maps framework requirements to one library of {cw.controls.length} canonical controls and
                compares frameworks through that library, never directly.
              </li>
              <li data-testid="unmapped-count">
                {n(reqCount - unmapped)} of {n(reqCount)} requirements map to at least one control. The other{" "}
                {plural(unmapped, "requirement")} map to none, and each records why.
              </li>
              <li>
                Each mapping records a relationship type, a confidence level, a rationale, and a source. Related mappings
                do not count as coverage.
              </li>
              <li>
                AI agents drafted, reviewed, and adjudicated the mappings
                {rec ? `, with ${n(rec.decided)} recorded decisions` : ""}. No human has yet checked each decision.
              </li>
              <li>The figures are indicative, and nothing here is legal advice.</li>
            </InShort>
          </Section>

          {/* ------------------------------------------------------------ Limitations */}
          <Section id="limitations" title="Known limitations" testId="limitations">
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>No human has yet checked each decision.</strong> AI agents drafted, reviewed, and adjudicated every
                mapping, and they can misread or misstate a source. The verification, confidence, and review labels show
                how much checking each requirement and mapping has had.
              </li>
              <li>
                <strong>The mappings are analyst judgement.</strong> No regulator or standards body endorses them, and
                another analyst could map some requirements differently.
              </li>
              {notPrimary > 0 ? (
                <li>
                  <strong>Some requirements rest on weaker sources.</strong> The project checked {n(notPrimary)} of{" "}
                  {n(reqCount)} requirements against a secondary source only, or not at all.
                </li>
              ) : null}
              <li>
                <strong>Coverage of a control is not compliance.</strong> A mapping shows that a framework addresses a
                topic, not that a firm&apos;s implementation satisfies the framework.
              </li>
              <li>
                <strong>Granularity differs between frameworks.</strong> One framework may state in a single principle what
                another spreads over many clauses. So the percentages are indicative: do not use them to rank frameworks.
              </li>
              <li>
                <strong>Frameworks change.</strong> Each framework shows its retrieval date. The dataset misses any later
                amendment until the project updates it.
              </li>
              <li>
                <strong>Risk tiers are illustrative.</strong> The low, medium, and high scale is not a regulatory
                classification, and a firm&apos;s own tiering may differ.
              </li>
              <li>
                <strong>Evidence examples are synthetic.</strong> They describe no real organisation.
              </li>
            </ul>
          </Section>

          {/* ------------------------------------------------------------ Disclaimer */}
          <Section id="disclaimer" title="Not legal advice">
            <p className="rounded-lg border-l-4 border-accent bg-surface p-4" data-testid="disclaimer">
              This crosswalk offers information and education only. It is not legal, regulatory, or compliance advice, and
              it creates no professional relationship. No publisher of the frameworks it covers is affiliated with it or
              endorses it. Read the source documents, and take advice from qualified professionals, before you rely on a
              framework&apos;s requirements.
            </p>
          </Section>

          {/* ------------------------------------------------------------ How */}
          <Section id="how" title="How the mappings were made">
            <ol className="list-decimal space-y-2 pl-6">
              <li>
                The project drafted the control library first: {cw.controls.length} controls in {cw.domains.length}{" "}
                domains, each with a stable ID, a summary, risk tiers, and evidence examples.
              </li>
              <li>
                AI research agents drafted each framework&apos;s requirements from the publisher&apos;s own documents.
                They recorded the version, status, official URL, and retrieval date.
              </li>
              <li>
                AI agents mapped each requirement to every control it touches, usually 1 to 3, under a written{" "}
                <a href="#drafting" className="link">
                  drafting standard
                </a>
                . {plural(unmapped, "requirement")} have no suitable control, and each records why.
              </li>
              <li>
                Separate AI reviewers, which drafted none of the mappings, challenged each relationship type and confidence
                level. They saw only the stored rationale.
              </li>
              <li>
                The maintainer, Guang Yi Chua, delegated adjudication to a third AI agent. It decided every dispute under
                written{" "}
                <a href="#mapping-rules" className="link">
                  rules
                </a>{" "}
                and recorded each reason in <span className="font-mono text-sm">review/disputed.md</span>. No human has yet
                checked each decision.
              </li>
              <li>A validator checks every file against its JSON Schema on every change.</li>
            </ol>
          </Section>

          {/* ------------------------------------------------------------ Coverage */}
          <Section id="coverage" title="How coverage is computed">
            <p>A framework&apos;s strength on a control comes from its strongest mapping to that control:</p>
            <DefTable
              caption="Coverage strength by strongest relationship"
              head={["Shown as", "Strongest mapping", "Strength"]}
              rows={[
                { key: "full", cells: [<CoverageBadge key="b" level="full" />, "Equivalent or broader", "1"] },
                { key: "partial", cells: [<CoverageBadge key="b" level="partial" />, "Partial or narrower", "0.5"] },
                {
                  key: "related",
                  cells: [<CoverageBadge key="b" level="related" />, "Related", "0 (shown apart from no mapping)"],
                },
                { key: "none", cells: [<CoverageBadge key="b" level="none" />, "None", "0"] },
              ]}
            />
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>Coverage percentage:</strong> the share of controls where the framework&apos;s strength is above 0.
                Related only does not count.
              </li>
              <li>
                <strong>Weighted coverage:</strong> the mean strength over the same controls, so a partial mapping counts
                as half.
              </li>
              <li>
                <strong>Domain coverage:</strong> the same two figures over the controls of one domain.
              </li>
            </ul>
            <p>
              The tools round percentages to whole numbers. The{" "}
              <Link href="/matrix/" className="link">
                matrix
              </Link>{" "}
              computes them over the controls shown, so filters change them.
            </p>
          </Section>

          {/* ------------------------------------------------------------ Gap */}
          <Section id="gap-analysis" title="How the gap analysis is computed">
            <p>
              The gap analysis tests each target requirement on its own. It takes the controls the requirement maps to with
              any relationship except related, then reads the baseline&apos;s strength on each of those controls.
            </p>
            <DefTable
              caption="Gap analysis results"
              head={["Result", "Rule"]}
              rows={[
                {
                  key: "covered",
                  cells: [
                    <GapBadge key="b" status="covered" />,
                    "The baseline has full strength on all of those controls, and the requirement is equivalent or narrower to each. Meeting the controls would meet the requirement.",
                  ],
                },
                {
                  key: "partly",
                  cells: [
                    <GapBadge key="b" status="partly-covered" />,
                    "The baseline has strength above 0 on at least one of those controls but fails the test for covered. A requirement that is broader than a control, or only partly overlaps it, can at best be partly covered.",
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
                    "The requirement has no such controls: it has no mapping, or only related mappings.",
                  ],
                },
              ]}
            />
            <p>
              The comparison runs through the controls and never compares the two frameworks&apos; text directly. So
              &ldquo;covered&rdquo; means the mapped controls overlap, not that the baseline meets the target requirement
              in every detail.
            </p>
          </Section>

          {/* ------------------------------------------------------------ Label definitions */}
          <Section id="label-definitions" title="Label definitions" testId="label-definitions">
            <p>Select a label to see its values. The guide&apos;s glossary gives a one-line meaning for each.</p>
            <div className="border-t border-line">
              <Block id="relationships" title="Relationship types" count={5}>
                <p>Read each type as &ldquo;the requirement is &hellip; the canonical control&rdquo;.</p>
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
                        "Useful context only. It does not count as coverage.",
                      ],
                    },
                  ]}
                />
                <p>
                  The project maps a requirement to every control it touches, usually 1 to 3, and adds no weak related
                  mappings as padding. The{" "}
                  <a href="#mapping-rules" className="link">
                    rules for applying the tests
                  </a>{" "}
                  settle the close calls.
                </p>
              </Block>

              <Block id="confidence" title="Confidence levels" count={3}>
                <DefTable
                  caption="Confidence levels"
                  head={["Level", "Meaning"]}
                  rows={[
                    {
                      key: "high",
                      cells: [
                        <ConfidenceBadge key="b" confidence="high" />,
                        "Explicit text in a primary source that the project checked. Possible only when the project has verified the requirement itself against that source.",
                      ],
                    },
                    {
                      key: "medium",
                      cells: [
                        <ConfidenceBadge key="b" confidence="medium" />,
                        "A reasonable reading that needs some interpretation, or a basis in secondary commentary.",
                      ],
                    },
                    {
                      key: "low",
                      cells: [
                        <ConfidenceBadge key="b" confidence="low" />,
                        "Analogy or inference, or a requirement text that no one has verified.",
                      ],
                    },
                  ]}
                />
                <p>So a mapping on a secondary or unverified requirement has at most medium confidence.</p>
              </Block>

              <Block id="origin" title="Mapping origin" count={2}>
                <p>Every mapping, link between frameworks, and risk-to-control mapping records its origin.</p>
                <DefTable
                  caption="Mapping origins"
                  head={["Origin", "Meaning"]}
                  rows={[
                    {
                      key: "official",
                      cells: [
                        <OriginBadge key="b" origin="official" />,
                        "The framework's own authors published it, and the project imported it as stated. The project recorded this judgement but did not make it.",
                      ],
                    },
                    {
                      key: "analyst",
                      cells: [<OriginBadge key="b" origin="analyst" />, "The project's own judgement, and the default."],
                    },
                  ]}
                />
                <p>
                  Some frameworks publish their own mappings to other frameworks. The project imports these as{" "}
                  <strong>links between frameworks</strong> and keeps them apart from the mappings to canonical controls.
                </p>
                <p>
                  Some published mappings cite an earlier numbering of the target, such as the section numbers of a
                  consultation paper that is now final. The link then points to the current reference, and a note keeps the
                  earlier citation.
                </p>
                <p>
                  When an analyst mapping contradicts an official one, the project favours neither. It imports official
                  links as printed and logs the difference in <span className="font-mono text-sm">review/disputed.md</span>.
                </p>
              </Block>

              <Block id="verification" title="Verification levels" count={3}>
                <p>Each requirement records how the project checked its content.</p>
                <DefTable
                  caption="Verification levels on requirements"
                  head={["Level", "Meaning"]}
                  rows={[
                    {
                      key: "primary",
                      cells: [
                        <VerificationBadge key="b" verification="primary" />,
                        "The project checked the requirement against the publisher's own text.",
                      ],
                    },
                    {
                      key: "secondary",
                      cells: [
                        <VerificationBadge key="b" verification="secondary" />,
                        "The project checked the requirement against reputable commentary only.",
                      ],
                    },
                    {
                      key: "unverified",
                      cells: [
                        <VerificationBadge key="b" verification="unverified" />,
                        "An AI agent drafted the requirement from recall, and no one has checked it. Treat it with caution.",
                      ],
                    },
                  ]}
                />
              </Block>

              <Block id="review" title="Review status" count={3}>
                <DefTable
                  caption="Review status of mappings"
                  head={["Status", "Meaning"]}
                  rows={[
                    {
                      key: "agreed",
                      cells: [
                        <ReviewBadge key="b" status="agreed" />,
                        "The reviewer agreed with the relationship type and confidence level. Or the adjudicator decided a dispute about the mapping, and the project applied the result.",
                      ],
                    },
                    {
                      key: "disputed",
                      cells: [<ReviewBadge key="b" status="disputed" />, "The reviewer disagreed, and the adjudicator has not yet decided."],
                    },
                    {
                      key: "unreviewed",
                      cells: [<ReviewBadge key="b" status="unreviewed" />, "No reviewer has checked this mapping yet."],
                    },
                  ]}
                />
                <p>
                  Disputed mappings count in the coverage and gap figures, as drafted, until the adjudicator records a
                  decision. Official and analyst mappings count in the same way.
                </p>
                <p data-testid="review-now">
                  In this release, {n(agreedNow)} of {n(cw.mappings.length)} mappings are agreed and {n(disputedNow)}{" "}
                  {disputedNow === 1 ? "is" : "are"} disputed.
                </p>
              </Block>
            </div>
          </Section>

          {/* ------------------------------------------------------------ Process detail */}
          <Section id="process" title="Process detail" testId="process">
            <p>The rules, records, and decisions behind the mappings, for readers who want to check the work.</p>
            <div className="border-t border-line">
              <Block id="mapping-rules" title="Rules for applying the tests" count={6} testId="mapping-rules">
                <p>
                  Adjudication set these rules on 19 December 2026. Most disputes arose because drafters and reviewers
                  applied different unwritten rules, not because they read the source differently. So adjudication settled
                  the rules first, and the individual decisions followed from them. Each decision in the adjudication record
                  names the rules it applies.
                </p>
                <ol className="space-y-4">
                  <Rule
                    id="rule-m1"
                    title="M1. Judge one topic at a time."
                    why={
                      <>
                        <p>
                          Mappings are many to many. A requirement that bundles 3 obligations has 3 mappings, and each says
                          how well that requirement covers that control.
                        </p>
                        <p>
                          If the project compared each whole requirement with one control, almost every mapping would become
                          partial. The gap analysis could then not tell a requirement that asks for less than the control
                          from one that asks for something different. Partial and narrower both count as half for coverage.
                          So the coverage figures did not move when the project retyped mappings under this rule, but the
                          gap analysis became more precise.
                        </p>
                      </>
                    }
                  >
                    Judge a mapping on the part of the requirement that addresses the control&apos;s topic, not on the whole
                    requirement. The requirement&apos;s other mappings carry the rest of what it asks. A requirement that
                    asks for less than the control on that topic, and adds nothing on it, is narrower. Use partial only
                    where the requirement adds something on the same topic that the control lacks.
                  </Rule>
                  <Rule
                    id="rule-m2"
                    title="M2. Parents and children."
                    why={
                      <p>
                        Judging a parent on its children&apos;s text counts the same evidence twice and inflates coverage at
                        the parent level. MindForge Considerations 10, 15, and 17 each have a single Practice that restates
                        the Consideration, so the crosswalk folds those Practices into the parent.
                      </p>
                    }
                  >
                    Some frameworks have parent and child requirements, such as a MindForge Consideration and its
                    Practices. Judge the parent on its own statement, and let the children carry their own mappings. Where
                    the crosswalk does not model the children separately, it folds their text into the parent, and the
                    framework&apos;s notes say so.
                  </Rule>
                  <Rule
                    id="rule-m3"
                    title="M3. Risk descriptions."
                    why={
                      <>
                        <p>
                          The relationship types compare two obligations, and a risk description is not an obligation. The
                          OWASP Top 10 differs from the NIST generative AI profile here. Each OWASP entry has its own
                          prevention and mitigation text, written as instructions, so OWASP mappings keep stronger types
                          where a mitigation is explicit. The NIST profile keeps its suggested actions in a separate,
                          optional section.
                        </p>
                        <p>
                          {nist600AllRelated
                            ? `As a result, all ${n(nist600Maps.length)} mappings from NIST AI 600-1, which the crosswalk models as its ${n(nist600Reqs)} risks, are related, and the profile shows no coverage. That follows from how the crosswalk models the profile, not from a judgement that it lacks content. Modelling its risks as a risk taxonomy, or its more than 200 suggested actions as requirements, would be the better long-term answer. The project has done neither yet.`
                            : "So a framework modelled as a list of risks can show related mappings only, and no coverage."}
                        </p>
                      </>
                    }
                  >
                    A text that describes a risk and prescribes nothing is related to the controls that mitigate it. A
                    stronger type needs text, in the entry itself, that calls for the mitigation. Optional suggested actions
                    elsewhere in the document do not count.
                  </Rule>
                  <Rule
                    id="rule-m4"
                    title="M4. Limited population."
                    why={
                      <p>
                        Meeting an article that applies to high-risk systems only does not meet a control that applies to
                        all AI, so equivalent fails its own test. The limit of the rule: EU AI Act Article 86 stays partial.
                        It requires an explanation of the AI system&apos;s role in the decision procedure, which the control
                        does not name.
                      </p>
                    }
                  >
                    Where the content matches the control but applies only to some systems or firms, for example high-risk
                    systems only, the type is narrower. If the requirement also adds something the control lacks, it is
                    partial.
                  </Rule>
                  <Rule
                    id="rule-m5"
                    title="M5. Graded wording."
                    why={
                      <p>
                        Most of the frameworks in scope are guidance, and almost all of their text is graded. A rule that
                        downgraded every &ldquo;should consider&rdquo; would erase the difference between supervisory
                        guidelines and a discussion paper. The useful line runs between text that expects something of the
                        institution and text that merely names an option.
                      </p>
                    }
                  >
                    A framework&apos;s nature and summary record whether it is binding. The relationship type does not. An
                    expectation in graded words (&ldquo;should consider&rdquo;, &ldquo;where relevant&rdquo;, &ldquo;as
                    appropriate&rdquo;) still counts as a call, and is usually narrower. A measure that the text names only
                    as an optional means or an example (&ldquo;may be supported by&rdquo;, &ldquo;can be used&rdquo;,
                    &ldquo;such as&rdquo;) is related. An equivalent or broader mapping that rests on qualified text has at
                    most medium confidence.
                  </Rule>
                  <Rule id="rule-confidence" title="Confidence.">
                    High confidence requires a requirement verified against the primary source. The validator enforces this.
                  </Rule>
                </ol>
                <p>
                  3 principles decided the close calls. First, prefer the weaker claim when the text is silent: a crosswalk
                  that overstates equivalence can lead a reader to skip work. Second, apply one rule everywhere. Third,
                  change the data only through a recorded decision that keeps the evidence.
                </p>
              </Block>

              <Block id="drafting" title="Drafting standard" testId="drafting">
                <p>Everyone who drafts or reviews framework files and mappings, person or AI agent, works to this standard.</p>
                <ul className="list-disc space-y-2 pl-6">
                  <li>
                    <strong>Verify before writing.</strong> For each framework, check on the publisher&apos;s own site the
                    current version, the status, the official URL, and whether the publisher has renamed, replaced, or
                    amended it. Record the source and the retrieval date. Prefer primary sources.
                  </li>
                  <li>
                    <strong>Record verification honestly.</strong> Mark each requirement primary, secondary, or unverified
                    (see{" "}
                    <a href="#verification" className="link">
                      verification levels
                    </a>
                    ). Never invent a clause, paragraph, or article number. Mark an unchecked requirement unverified instead
                    of guessing its number.
                  </li>
                  <li>
                    <strong>Granularity.</strong> Set requirements at the level a practitioner would cite: a principle, a
                    numbered paragraph group, an article, a subcategory, or an Annex control. Each should carry one main
                    obligation where possible. Leave out definitions, scope statements, and purely procedural sections, or
                    list them as unmapped with a reason ({plural(unmapped, "requirement")} in this release).
                  </li>
                  <li>
                    <strong>Requirement IDs.</strong> An ID is the framework ID, a colon, and a slug of the reference, for
                    example <Code>eu-ai-act:art-14</Code>. In an ID, a hyphen joins the two ends of an unbroken range, and
                    an underscore joins parts that are not contiguous. So <Code>mas-airg:4.10_4.12-4.13</Code> covers
                    paragraphs 4.10, 4.12, and 4.13, and not 4.11.
                  </li>
                  <li>
                    <strong>Rationale.</strong> One sentence, 20 to 400 characters, that says why the relationship type
                    fits. It names the specific overlap or difference and does more than restate the two titles.
                  </li>
                  <li>
                    <strong>Own words.</strong> Every summary paraphrases its source and quotes at most a short phrase (see{" "}
                    <a href="#copyright" className="link">
                      copyright approach
                    </a>
                    ). Use no employer or client information, and synthetic examples only.
                  </li>
                  <li>
                    <strong>Keep the control library fixed while mapping.</strong> Map a requirement with no good home as
                    related, or list it as unmapped, and report the gap. Only a separate decision can change the library.
                  </li>
                </ul>
              </Block>

              <Block id="adjudication" title="How disputes were adjudicated" testId="adjudication">
                <p>
                  AI agents filled all 3 roles. Drafters drafted the mappings. Reviewers, who drafted none, saw only the
                  stored rationale. An adjudicator, who had neither drafted nor reviewed any mapping, acted under a
                  delegation the maintainer gave on 19 December 2026.
                </p>
                <p>
                  The adjudicator read every dispute, the reviewer&apos;s reason, the drafter&apos;s rationale, and the
                  control text. It checked the source text where a decision turned on a fact.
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
                      The items reviewed are mappings to controls, links between frameworks, and risk-to-control mappings.
                      Separately, the reviewers logged {n(rec.contradictions)} places where an analyst mapping contradicts
                      a mapping the framework&apos;s own authors published. That makes {n(rec.entries)} entries in the
                      dispute log, and each has a recorded decision with its reason.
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
                        <strong>Why the acceptance rate is high.</strong> Most of the {n(rec.mapping_disputes)} disputes
                        about mappings moved to a weaker or more precise claim, and {n(rec.removed)} removed a mapping. The
                        reviewers cited the source text for each. The adjudicator accepted a move to a stronger claim only
                        where the reviewer pointed to explicit text.
                      </li>
                      <li>
                        <strong>Rationales.</strong> The adjudicator rewrote {n(rec.rationales_rewritten)} rationales where
                        the old sentence argued for the superseded type. The record keeps the drafter&apos;s rationale.
                      </li>
                      <li>
                        <strong>Mappings added.</strong> The reviewers proposed {n(rec.added)} mappings that the drafters had
                        missed, and the adjudicator accepted all of them because each cites specific text. The adjudicator
                        wrote the stored rationale for each, and no third party has checked them.
                      </li>
                      <li>
                        <strong>Consistency.</strong> The adjudicator retyped {n(rec.retyped_for_consistency)} agreed
                        mappings to follow rule M1, as the reviewer had asked once adjudication settled the rule.
                      </li>
                    </ul>
                    <Disclosure title="Disputes by framework" testId="adjudication-by-framework">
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
                    </Disclosure>
                  </>
                ) : null}
                <Disclosure title="Effect on the dataset" testId="adjudication-effect">
                  <div className="prose-block">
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
                      The first column comes from the decision log. The second comes from the dataset in this release, so
                      it moves as the data changes. At adjudication, weighted coverage fell by 0 to 5 percentage points for 12 of the
                      14 frameworks. It rose by 1 point for MindForge because of the added mappings. It fell from 9 to 0 for
                      NIST AI 600-1 under rule M3.
                    </p>
                  </div>
                </Disclosure>
                <Disclosure title="Decisions about MindForge's own published mappings">
                  <ul className="list-disc space-y-2 pl-6">
                    <li>
                      <strong>Analyst mappings that differ from MindForge&apos;s table.</strong> MindForge publishes its own
                      mapping to the FEAT principles and the MAS guidelines. The project imports those links as printed and
                      never alters them. Analyst mappings follow the text of each Consideration and Practice, and any
                      difference stays visible. Seeing where a separate reading departs from the publisher&apos;s own table
                      is the point of holding both.
                    </li>
                    <li>
                      <strong>A possible row misalignment in the source.</strong> A reviewer observed that the table twice
                      credits a FEAT principle to the Consideration just before the one whose Practice text matches it. The
                      document cannot confirm this. So the project imports the table as printed, and the two links carry a
                      note labelled as an analyst observation.
                    </li>
                    <li>
                      <strong>Precision of imported links.</strong> MindForge links to whole sections of the MAS
                      guidelines. Each link now records whether the source cites a requirement, a section, or a whole
                      framework. A reader then cannot mistake a link to a section for many paragraph-level links that the
                      publisher never made.
                    </li>
                  </ul>
                </Disclosure>
                <p>
                  No human has checked the decisions one by one. The repository keeps each decision with the draft, the
                  reviewer&apos;s proposal, the current data, and the reason. To change a decision, edit that record and
                  rerun one script. Editing the data alone never settles a dispute.
                </p>
              </Block>

              <Block id="lifecycle" title="Lifecycle stages" count={cw.lifecycle_stages.length || undefined}>
                {cw.lifecycle_stages.length > 0 ? (
                  <>
                    <p>
                      The project tags controls with the lifecycle stages where they mainly operate. The{" "}
                      {cw.lifecycle_stages.length} stages come from the Project MindForge AI risk management handbooks:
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
                  <p>The project tags controls with the lifecycle stages where they mainly operate.</p>
                )}
                <ul className="list-disc space-y-2 pl-6">
                  <li>
                    The stage names come from the source. The <strong>tags on controls are analyst judgement</strong>: the
                    source does not assign controls to stages.
                  </li>
                  <li>
                    Enterprise-level controls that no stage fits carry no tag. The tools show them as &ldquo;not stage
                    specific&rdquo;, and only when no stage filter is active.
                  </li>
                  <li>
                    When you select stages on the control library, the matrix, or AI risks, the page shows items tagged
                    with at least one of them. The matrix then computes coverage over the controls shown.
                  </li>
                </ul>
              </Block>

              <Block id="risk-taxonomy" title="Risk taxonomy">
                <p>
                  <Link href="/risks/#taxonomy-source-mindforge" className="link">
                    AI risks
                  </Link>{" "}
                  lists the risks that a framework itself sets out, grouped by the framework&apos;s own dimensions.
                  {cw.risk_taxonomies.length > 0
                    ? ` The dataset holds ${cw.risk_taxonomies.length === 1 ? "1 taxonomy" : `${cw.risk_taxonomies.length} taxonomies`}: ${cw.risk_taxonomies.map((t) => t.name).join(", ")}.`
                    : " The dataset has none yet."}
                </p>
                <ul className="list-disc space-y-2 pl-6">
                  <li>
                    Each risk has an ID, a short title, a paraphrased summary, its lifecycle stages, and a flag where the
                    source tags it as a top risk of the Association of Banks in Singapore (ABS).
                  </li>
                  <li>
                    Each risk links to the controls that mitigate it, with a rationale, a confidence level, an origin, and a
                    review status. These mappings are analyst judgement unless labelled official.
                  </li>
                  <li>
                    Sometimes the source documents disagree, for example on how many risks carry the top risk tag. The data
                    then records the disagreement, and the AI risks page shows it in its notes on the source. The project
                    does not resolve it silently.
                  </li>
                  <li>
                    Risk-to-control mappings do not count towards the coverage or gap figures, which use requirement mappings
                    only.
                  </li>
                </ul>
              </Block>

              <Block id="design-decisions" title="Design decisions" testId="design-decisions">
                <p>
                  What the project decided about its shape, and why, as recorded on 19 December 2026. The AI adjudicator
                  wrote these factual records of the build. They are not the maintainer&apos;s opinions.
                </p>
                <dl className="space-y-4">
                  <div>
                    <dt className="font-semibold">A canonical control library instead of pairwise mappings</dt>
                    <dd className="mt-1">
                      The project maps every framework to one library of {cw.controls.length} controls in{" "}
                      {cw.domains.length} domains and compares frameworks through it. With {fwCount} frameworks, pairwise
                      mapping would need {n(pairwise)} separate crosswalks, and each new framework would add one per
                      existing framework. The library design needs one mapping file per framework and gives a consuming
                      application a stable list of controls to key on. The cost: every comparison between two frameworks
                      passes through two judgement calls, so the gap analysis is indicative.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">How the project chose the controls and domains</dt>
                    <dd className="mt-1">
                      The project drafted the library before any mapping. It has added, changed, or removed no control
                      since, including in adjudication, because the library is a contract with a consuming application.{" "}
                      <a href="#open-questions" className="link">
                        What remains open
                      </a>{" "}
                      lists the themes with no good home.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Relationship types and confidence levels</dt>
                    <dd className="mt-1">
                      5 relationship types, each with a test, and 3 confidence levels. Adjudication added 5 rules for
                      applying the tests and restricted high confidence to requirements verified against the primary source.
                      Where the text is silent, the project prefers the weaker claim.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Requirement granularity</dt>
                    <dd className="mt-1">
                      Requirements sit at the level a practitioner would cite, and each framework&apos;s notes state that
                      level. The crosswalk models both MindForge Considerations and Practices, and judges the parent on its
                      own statement.
                      {nist600Reqs > 0
                        ? ` It models NIST AI 600-1 as its ${n(nist600Reqs)} risks, so all of that profile's mappings are related and it shows no coverage.`
                        : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">AI agents for drafting and review, and how the adjudicator decides disputes</dt>
                    <dd className="mt-1">
                      3 separate roles, all AI agents: drafters, reviewers that saw only the stored rationale, and an
                      adjudicator that did neither.
                      {rec
                        ? ` The reviewers disputed ${n(rec.disputed)} of ${n(rec.reviewed)} items and logged ${n(rec.contradictions)} contradictions with official mappings. The adjudicator accepted the reviewer on ${n(rec.outcomes.accept_reviewer)} entries, kept ${n(rec.outcomes.keep_as_drafted)} as drafted, and decided ${n(rec.outcomes.other)} differently from both. It decided the ${n(rec.outcomes.contradictions)} contradictions one by one and added ${n(rec.added)} mappings the reviewers had proposed.`
                        : ""}{" "}
                      The repository records every decision with its reason, and a later decision can overturn any of them.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Paywalled and copyrighted sources</dt>
                    <dd className="mt-1">
                      All summaries paraphrase and link to their source. For ISO/IEC 42001 the data holds only clause and
                      control IDs, short titles, and one-line summaries the project wrote. The validator enforces the length
                      limit.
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
              </Block>

              <Block id="scope" title="What is out of scope" testId="scope">
                <ul className="list-disc space-y-2 pl-6">
                  <li>
                    <strong>Frameworks other than the {fwCount} listed</strong> on the{" "}
                    <Link href="/frameworks/" className="link">
                      frameworks page
                    </Link>
                    . For example, the crosswalk does not map IMDA&apos;s Starter Kit for Testing Agentic Systems (October
                    2026).
                  </li>
                  <li>
                    <strong>The suggested actions of NIST AI 600-1.</strong> The crosswalk models the profile as its risks.
                    Its optional suggested actions sit in a separate section, which the crosswalk does not model.
                  </li>
                  <li>
                    <strong>Preliminary papers</strong> that state they create no requirements.
                  </li>
                  <li>
                    <strong>Definitions, scope statements, and purely procedural sections</strong> of a framework. The
                    project leaves these out or lists them as unmapped with a reason.
                  </li>
                  <li>
                    <strong>Themes with no canonical control.</strong> {CONTROL_GAPS.length} themes that the frameworks raise
                    have no control of their own. See{" "}
                    <a href="#open-questions" className="link">
                      what remains open
                    </a>
                    .
                  </li>
                  <li>
                    <strong>Advice and assurance.</strong> Nothing here is legal advice, and the dataset assesses no
                    firm&apos;s implementation.
                  </li>
                </ul>
              </Block>

              <Block id="open-questions" title="What remains open" testId="open-questions">
                <p>
                  The drafting and review agents raised 9 cross-cutting questions. Adjudication decided the first 8, on how
                  to apply the tests and how to treat MindForge&apos;s own published mappings, as described above. The
                  ninth recorded a fact. The MindForge handbooks predate the final MAS Guidelines of 7 October 2026 and
                  still call them proposed. So links point to the final section numbers, and a note keeps the consultation
                  reference.
                </p>
                <SubHeading id="control-gaps" level={4}>
                  Gaps in the control library
                </SubHeading>
                <p>
                  Requirements on {CONTROL_GAPS.length} themes had no good home in the control library. The project added
                  no control, because the library is a shared contract. Several of the Singapore core 5 frameworks raise 2
                  themes, which makes them the strongest candidates for a later version: environmental impact and
                  sustainability, and AI strategy and the case for using AI at all. A use-case-level check against the
                  firm&apos;s own values (FEAT Principle 5) is a third.
                </p>
                <Disclosure title={`All ${CONTROL_GAPS.length} themes and where they arise`} testId="control-gaps">
                  <DefTable
                    caption="Themes with no canonical control"
                    head={["Theme", "Raised by"]}
                    minWidth="30rem"
                    rows={CONTROL_GAPS.map((g) => ({ key: g.theme, cells: [g.theme, g.raised] }))}
                  />
                </Disclosure>
                <SubHeading id="not-yet-checked" level={4}>
                  Checks not yet made
                </SubHeading>
                <ul className="list-disc space-y-2 pl-6">
                  <li>No human has checked the adjudication decisions one by one.</li>
                  <li>
                    The {rec ? n(rec.added) : ""} mappings added in adjudication rest on the agreement of the reviewer and
                    the adjudicator. No third party has checked them.
                  </li>
                  <li>
                    {notPrimary > 0
                      ? `The project checked ${n(notPrimary)} of ${n(reqCount)} requirements against a secondary source only, or not at all. Their mappings cannot carry high confidence.`
                      : "The project checked every requirement in this release against its primary source."}
                  </li>
                </ul>
                <SubHeading id="sources-to-recheck" level={4}>
                  Sources to recheck
                </SubHeading>
                <p>
                  The project rechecked all {fwCount} frameworks against their live sources on 19 December 2026. None had
                  been superseded, withdrawn, or re-versioned since first retrieval. These points remain to watch:
                </p>
                <Disclosure title={`${SOURCES_TO_RECHECK.length} sources to watch`} testId="sources-to-recheck">
                  <dl className="space-y-3">
                    {SOURCES_TO_RECHECK.map((s) => (
                      <div key={s.source}>
                        <dt className="font-semibold">{s.source}</dt>
                        <dd className="mt-0.5">{s.note}</dd>
                      </div>
                    ))}
                  </dl>
                  {hasIso ? (
                    <p className="mt-3 text-sm text-muted">
                      In this release, {n(isoHigh)} ISO/IEC 42001 {isoHigh === 1 ? "mapping has" : "mappings have"} high
                      confidence.
                    </p>
                  ) : null}
                </Disclosure>
              </Block>

              <Block id="copyright" title="Copyright approach">
                <ul className="list-disc space-y-2 pl-6">
                  <li>
                    Requirement summaries paraphrase the source in the project&apos;s own words and link to it. They quote
                    at most a short phrase and never copy source text in bulk.
                  </li>
                  <li>
                    ISO/IEC 42001 is a paywalled standard. For it, the dataset holds only clause and control IDs, short
                    titles, and the project&apos;s own one-line summaries. The validator holds each summary to 200
                    characters. Its framework page says &ldquo;identifiers and titles only&rdquo;.
                  </li>
                  <li>The framework documents remain the property of their publishers. Read the source for the text.</li>
                </ul>
              </Block>
            </div>
          </Section>

          {/* ------------------------------------------------------------ Report */}
          <p id="report" className="mt-12 scroll-mt-24 text-base" data-testid="report">
            Found an error?{" "}
            <Link href="/about/#contribute" className="link">
              Report it
            </Link>{" "}
            with the requirement ID, the control ID, and the source text.
          </p>
        </div>
      </PageBody>
    </>
  );
}
