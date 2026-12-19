# Open questions for the maintainer

These are cross-cutting points raised by the drafting and review agents. They are questions of method or scope, not individual disputes. Individual disputes are in [`disputed.md`](disputed.md).

**Status, 19 December 2026.** Questions 1 to 8 were decided in adjudication, and the decision and reasoning for each are in [`docs/DECISIONS.md`](../docs/DECISIONS.md) (rules M1 to M5 for questions 1 to 5, and F1 to F4 for questions 6 to 8). Question 9 records a fact and needed no decision. The gaps in the control library were considered and no control was added in this release. The questions are kept below as they were raised.

## Questions of method

1. **How to type a requirement that bundles several obligations.** Reviewers judged the relationship type by the part of the requirement that addresses the control. Drafters sometimes judged the requirement as a whole, which pushes mappings towards `partial`. `docs/MAPPING_GUIDE.md` does not say which reading applies. Many `partial` versus `narrower` disputes, and about half of the disputed HKMA `equivalent` mappings, turn on this one ruling.
2. **Parent and child requirements.** For MindForge, should a Consideration be judged on its own statement, or on its statement together with its Practices? The drafted file is not consistent.
3. **Risk lists as requirements.** NIST AI 600-1 and the OWASP Top 10 describe risks with suggested mitigations. The NIST reviewer capped every such mapping at `related`; the OWASP reviewer accepted stronger types where the mitigation text is explicit. One rule is needed. An option is to remodel the 12 NIST AI 600-1 risks as a risk taxonomy, as was done for MindForge.
4. **Scope-limited requirements.** For the EU AI Act the drafter used `narrower` where the only difference from a control is that the article applies to high-risk systems only. The reviewer found the convention sound but applied to only half of the cases it fits.
5. **Graded wording.** MAS AIRG places many Section 5 items under areas an institution "should consider", and uses "could consider" and "where relevant" elsewhere. Should conditional wording cap the relationship type, the confidence level, or neither?

## MindForge official mappings

6. **Analyst mappings that contradict Appendix D.** Nine contradictions are logged in `disputed.md`. In six, MindForge links a Consideration to a FEAT principle or guideline section and the analyst mappings give them no shared control. In three, MindForge states no direct principle and the analyst mappings imply a strong overlap.
7. **Possible row misalignment in the source.** The reviewer observed that Appendix D twice credits a FEAT principle to the Consideration just before the one whose Practice text matches it (C8 where C9 fits, and C10 where C11 fits). This is a hypothesis only. The data imports the table as printed.
8. **Granularity of imported links.** MindForge's links to the MAS guidelines are at section level. The data lists every paragraph group under the section as a target, with a note saying so, and records the C2 row ("foundational" to all principles) as a link to all 14 FEAT principles. Should these be shown differently so that they are not read as paragraph-level official links?
9. **Handbook wording.** The MindForge handbooks predate the final Guidelines of 7 October 2026 and still refer to them as proposed. Links point to the final section numbers and keep the consultation reference as a note.

## Gaps in the canonical control library

Requirements that had no good home, by theme. No control was added or changed, because the library is a shared contract.

- **Environmental impact and sustainability:** NIST AI RMF MEASURE 2.12, NIST AI 600-1, AI Verify, the IMDA generative AI framework, and the MindForge taxonomy.
- **AI strategy and the case for using AI at all:** HKMA (board-approved AI strategy), NIST AI RMF MAP 1.3 and MAP 3.1, Veritas G7, and AI Verify.
- **Model, system, and feature selection:** MAS AIRG para 5.12 to 5.13.
- **Phased rollout and pilots outside agentic AI:** MAS AIRG and MindForge C13.
- **Customer opt-out from AI:** HKMA and the IMDA Model Framework.
- **External registration, conformity assessment, and disclosure to authorities:** EU AI Act Arts. 16, 43, and 49, and the IMDA generative AI framework.
- **Workforce diversity and the composition of governance teams:** NIST AI RMF GOVERN 3.1 and MindForge C16.
- **Concern reporting, whistleblowing, and vulnerability disclosure:** ISO/IEC 42001 A.3.3 and AI Verify.
- **Management system mechanics:** ISO/IEC 42001 context, scope, objectives, communication, and document control.
- **Parity of ethical standards between AI and human decisions:** FEAT P6.
- **Group frameworks and local accountability:** MAS AIRG para 3.6.
- **Stakeholder engagement beyond individual recourse, consumer education, and financial inclusion:** NIST AI RMF and HKMA.
- **Loss of staff skills as agents take over tasks, and "AI overseeing AI":** the IMDA agentic AI framework and HKMA.

Controls that had little or no MindForge coverage when reviewed, although the reviewer found handbook text that touches them: CC-RISK-02, CC-FAIR-03, CC-TRAN-03, CC-HUM-04, CC-SEC-03, and CC-MON-02. Mappings to all six were added in adjudication. No agentic control is used in the MindForge mappings or taxonomy.

## Sources to recheck

- **ISO/IEC 42001:** iso.org blocked automated access. Annex A identifiers and titles were confirmed through secondary summaries, and clause titles through the published table of contents. No control text was read, so no ISO mapping has high confidence.
- **NIST AI RMF:** a draft successor (SI RMF 2.0) was released on 9 December 2026, with comments due 8 February 2027. Some subcategories are reworded in the draft. Mappings stay on version 1.0 and will need revisiting if 2.0 is finalised.
- **HKMA:** the HKMA document repository still labels the 2019 High-level Principles as current, although the guidance of 15 October 2026 says it supersedes them. A discussion paper is open for responses until 1 February 2027.
- **IMDA agentic AI framework:** version 1.5 still invites feedback, so a later version is possible.
- **EU AI Act:** per-article deep links could not be loaded on EUR-Lex itself and were checked against the same text on the Publications Office site.
- **Veritas Toolkit:** on 19 December 2026 the toolkit's GitHub organisation stated that its source repositories are no longer public and are not maintained, with releases still on PyPI. The MAS Veritas page still links to it.
- **IMDA testing guidance for agentic systems:** IMDA published a Starter Kit for Testing Agentic Systems for Safety and Reliability (version 1.0) on 14 October 2026. It is not in scope and is not mapped.
- **ISO/IEC 42001, European adoption:** EN ISO/IEC 42001:2026 was confirmed on the BSI site on 19 December 2026, with no technical differences from the 2023 edition.

All 14 frameworks were rechecked against their live sources on 19 December 2026. No framework had been superseded, withdrawn, or re-versioned since the first retrieval on 18 December 2026. The corrections from that recheck are recorded in each framework file's change notes and sources.
