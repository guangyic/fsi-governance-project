# Decision log

This file records the decisions of method and scope taken in adjudication on 19 December 2026, with the reasoning for each. Item-level decisions on the 186 review disputes are in [`review/decisions.yaml`](../review/decisions.yaml) and are shown beside each dispute in [`review/disputed.md`](../review/disputed.md).

## Who decided, and how to overturn a decision

The maintainer delegated these decisions to an AI agent acting as adjudicator. The adjudicator neither drafted nor reviewed any mapping. It read every dispute, the reviewer's reason, the drafter's rationale, and the control text, and checked the source text where a decision turned on a fact.

Every decision is open to revision by the maintainer:

- To change a rule below, edit this file and `docs/MAPPING_GUIDE.md`, then revisit the decisions that cite the rule. Each decision in `review/decisions.yaml` lists the rules it applies.
- To change one decision, edit its entry in `review/decisions.yaml` and run `npx tsx scripts/apply-review.ts`. The script applies the result to the data and regenerates `review/disputed.md`.

## Principles used

Three principles decided the close calls.

1. **Prefer the weaker claim when the text is silent.** A crosswalk that overstates equivalence is more harmful than one that understates it, because a reader may rely on it to skip work. The burden of proof sits with the stronger relationship type and the higher confidence level.
2. **One rule, applied everywhere.** Most disputes came from two agents applying different unwritten rules, not from disagreement about the source. The rule was settled first, and the items followed from it.
3. **Keep the evidence.** A decision changes the data only through a recorded entry that shows what was drafted, what the reviewer proposed, what is in the data now, and why.

## Rules of method

### M1. Judge one topic at a time

**Decision.** A mapping is judged on the part of the requirement that addresses the control's topic, not on the requirement as a whole.

**Why.** Mappings are many to many. A requirement that bundles three obligations has three mappings, and each should say how well that requirement covers that control. If the whole requirement is compared with one control, almost every mapping becomes `partial`, the `narrower` type stops being usable, and the gap analysis cannot tell "asks for less than the control" from "asks for something different". The per-topic reading is the grain at which the data is stored, so it is the grain at which it should be typed.

**Effect.** 63 mappings moved from `partial` to `narrower`. Both types score 0.5 for coverage, so the coverage figures do not move, but the gap analysis becomes more precise. Twelve MindForge Consideration mappings that the reviewer had agreed were retyped the same way for consistency. They are listed in `review/disputed.md` under "Agreed mappings changed to follow a ruling".

### M2. Parents and children

**Decision.** A MindForge Consideration is judged on its own statement. Its Practices carry their own mappings. Considerations 10, 15, and 17, whose Practices are not modelled separately, are judged with their Practice text folded in.

**Why.** Judging a parent on its children's text counts the same evidence twice and inflates coverage at the parent level.

### M3. Risk descriptions

**Decision.** A text that describes a risk and prescribes nothing maps as `related` to the controls that mitigate it. A stronger type needs text, in the entry being modelled, that calls for the mitigation.

**Why.** The relationship types compare two obligations. A risk description is not an obligation, so the tests for `narrower` and `partial` cannot be applied to it. The two reviewers had reached different results for NIST AI 600-1 and the OWASP Top 10, and the difference is real: each OWASP entry includes a prevention and mitigation section written in the imperative, while the NIST profile keeps its suggested actions in a separate, optional section tagged to several risks.

**Effect.** All mappings from NIST AI 600-1 are now `related`, and one was removed. The profile therefore shows no coverage in the matrix. This is the most visible consequence of the adjudication, and it follows from how the profile is modelled here (12 risks, not the 200 or so suggested actions), not from a judgement that the profile lacks content. The framework's notes say so. OWASP mappings keep their stronger types where a mitigation is explicit.

**Not done.** Remodelling the 12 NIST risks as a risk taxonomy, as was done for MindForge, or modelling the suggested actions as requirements, would be the better long-term answer. Both are new modelling work and neither was needed to settle the disputes.

### M4. Limited population

**Decision.** Where the content matches the control but applies only to some systems or firms, the type is `narrower`. If the requirement also adds something the control lacks, the type is `partial`.

**Why.** Meeting an article that applies to high-risk systems only does not meet a control that applies to all AI, so `equivalent` fails its own test. The drafter of the EU AI Act file had this convention and applied it to about half of the cases it fits.

**Example of the limit.** EU AI Act Article 86 stays `partial`, against the reviewer's proposal, because it requires an explanation of the AI system's role in the decision procedure, which the control does not name.

### M5. Graded wording

**Decision.** Conditional wording caps neither the relationship type nor the confidence level by itself. Whether a framework is binding is recorded in its `nature` and in the summary. Within that:

- a graded expectation ("should consider", "where relevant", "as appropriate") is still a call, and is usually `narrower`;
- a measure that is only mentioned as an optional means or an example ("may be supported by", "can be used", "such as") is `related`; and
- an `equivalent` or `broader` mapping that rests on qualified text is at most `medium` confidence.

**Why.** Most of the frameworks in scope are guidance, and almost all of their text is graded. A rule that downgraded every "should consider" would erase the difference between MAS AIRG and a discussion paper. The useful line is between text that expects something of the institution and text that merely names an option.

### Confidence

**Decision.** `high` confidence is allowed only on a requirement whose `verification` is `primary`. The guide previously barred it only on `unverified` requirements.

**Why.** The guide defines `high` as an explicit textual basis in a primary source that was checked, so a requirement checked only against commentary cannot support it. The published data already met the stricter rule, and the validator now enforces it.

## The disputes

| Outcome | Entries |
|---|---|
| Reviewer's proposal accepted | 175 |
| Kept as drafted (EU AI Act Article 86) | 1 |
| Other: reviewer's type accepted at a lower confidence (AI Verify 1.1 and 1.7 to CC-TRAN-05) | 1 |
| Contradictions between analyst and official mappings, decided individually | 9 |
| **Total** | **186** |

The reviewers' proposals were accepted at a high rate for a reason that can be checked: of the 168 mapping disputes, 154 move to a weaker or more precise claim, 2 remove a mapping, and 1 was kept as drafted, and the reviewers cited the source text for each. The 11 that move to a stronger claim were accepted only where the reviewer pointed to explicit text. One of these, MindForge C2 Practice 1 to CC-INV-02, was checked against the handbook because the reviewer said the drafter had misread it.

Rationales were rewritten for 67 mappings where the old sentence argued for the superseded type. The drafter's rationale is preserved in `review/disputed.md`.

Effect on the dataset:

| | Before | After |
|---|---|---|
| Mappings | 931 | 957 |
| `equivalent` | 107 | 73 |
| `broader` | 10 | 14 |
| `narrower` | 215 | 324 |
| `partial` | 442 | 362 |
| `related` | 157 | 184 |
| High confidence | 389 | 377 |
| Flagged as disputed | 168 | 0 |

Weighted coverage fell by zero to five percentage points for 12 of the 14 frameworks, rose by one point for MindForge because of the added mappings, and fell from 9 to 0 for NIST AI 600-1 under rule M3.

### Mappings added

The reviewers proposed 28 mappings that the drafters had missed. All 28 were accepted, because each cites specific text and most fill a control that the framework otherwise did not reach. The rationale stored with each is the adjudicator's. They carry `review_status: agreed` because the reviewer and the adjudicator agree, but no third party has checked them, and `review/disputed.md` lists them so that they can be found.

### Meaning of `agreed`

`review_status: agreed` now means that the reviewer agreed with the mapping as drafted, or that a dispute about it was decided and the result applied. The ids of the mappings that went through adjudication are in `review/decisions.yaml`. A separate status for adjudicated mappings was considered and not added, because it would change an enumerated field that consumers already validate against.

## MindForge official mappings

### F1 and F2. Analyst mappings that differ from Appendix D

**Decision.** Official links are imported as printed and are never altered. Analyst mappings follow the text of each Consideration and Practice. Where the two differ, the difference stays visible, and no analyst mapping is added only to make the two agree. Three mappings were added because the handbook text supports them on its own terms (C7 Practice 1 to CC-FAIR-01, C11 Practice 4 to CC-TRAN-03, and C12 Practice 1 to CC-FAIR-03), and they happen to narrow two of the nine differences.

**Why.** The value of holding official and analyst mappings side by side is that a reader can see where an independent reading of the text departs from the publisher's own table. Forcing agreement would destroy that signal.

### F3. Possible row misalignment in Appendix D

**Decision.** The table is imported as printed. The links from Consideration 8 to FEAT Principle 2 and from Consideration 10 to Principles 12 to 14 now carry a note, labelled as an analyst observation, that the matching Practice text sits under the next Consideration.

**Why.** It is a hypothesis about the source and cannot be confirmed from the document. A labelled note informs the reader without rewriting what MAS published.

### F4. Granularity of imported links

**Decision.** A new optional field, `target_scope`, records whether the source cites a requirement, a section, or a whole framework. The explorer and the CSV show it.

**Why.** MindForge links to whole sections of the MAS guidelines. Listing every paragraph group under the section is useful for navigation, but without a marker it reads as 20 or so paragraph-level official links that MAS never made.

## The canonical control library

**Decision.** No control was added, changed, or removed. The 13 themes that had no good home are kept as documented limits in [`review/open-questions.md`](../review/open-questions.md).

**Why.** The library is a contract with a consuming application, and a stable contract is worth more at this stage than completeness at the edges. Most of the 13 themes are either outside the core of AI risk management for a financial institution (management system mechanics, external registration) or are covered in part by an existing control. Two are the strongest candidates for a later version, because several frameworks in the FSI lens raise them: environmental impact and sustainability, and AI strategy and the case for using AI at all. A use-case-level check against the firm's values (FEAT Principle 5) is a third.

## Other decisions

- **Requirement ids that read as ranges.** Five MAS AIRG ids looked like unbroken ranges and were not. They were renamed, and the guide now states the convention: a hyphen joins the ends of an unbroken range, and an underscore joins items that are not contiguous. This changes five ids in the published data and is recorded in the schema changelog.
- **Gap analysis.** A target requirement now counts as covered only if it is `equivalent` or `narrower` to every control it maps to, and the baseline fully covers those controls. A requirement that is `broader` than a control, or only partly overlaps it, asks for something the control lacks, so the most it can be is partly covered. The previous rule looked only at the baseline side and so overstated cover.
- **Briefs to the AI agents.** The drafting and review briefs stay in the repository, so that the method can be inspected and repeated.

## Not decided here

- The wording of the "Design decisions" section of the README beyond a factual record. That section is the maintainer's voice.
- Whether to deploy, and where.
- Sources that could not be fetched by script (the ISO and EUR-Lex pages themselves) were checked through other official channels, as noted in `review/open-questions.md`.
