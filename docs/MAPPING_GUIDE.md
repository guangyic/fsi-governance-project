# Mapping guide

This guide is the working standard for anyone who drafts or reviews framework files and mappings, whether a person or an AI agent.

## Files

For a framework with id `<fw>`:

- `data/frameworks/<fw>.yaml`: metadata and requirements. Schema: `schema/framework.schema.json`.
- `data/mappings/<fw>.yaml`: mappings to canonical controls. Schema: `schema/mappings.schema.json`.

The canonical controls are in `data/canonical-controls.yaml`. Do not edit that file while drafting mappings. If a requirement has no good home, map it as `related` or list it under `unmapped`, and report the gap to the maintainer.

Run `npm run validate` before you finish. It must pass for your files.

## Verify before you write

For every framework, check the publisher's own site for:

1. The current version or edition.
2. The status: `final`, `consultation`, or `superseded`.
3. The official URL (https).
4. Whether it has been renamed, replaced, or amended. If so, use the current version and record the change in `change_notes`.

Record `source_url` and `retrieved_on` (the date you checked). Prefer primary sources. Where you could only confirm something through commentary, add the commentary under `additional_sources` with `kind: secondary`.

Set `verification` on each requirement honestly:

- `primary`: you checked the requirement against the publisher's own text in this session.
- `secondary`: you checked it against reputable commentary only.
- `unverified`: drafted from recall and not checked. Use this rather than guess a clause number.

Never invent clause, paragraph, or article numbers.

## Copyright

- Write every `summary` in your own words. Quote at most a short phrase. Never copy source text in bulk.
- ISO/IEC 42001 is paywalled: `content_policy: ids-and-titles-only`. Store only clause and control identifiers, short titles, and our own one-line summary (200 characters at most).
- All other frameworks: `content_policy: paraphrase`.

## Requirement granularity

Choose the level at which a practitioner would cite the framework: a principle, a numbered paragraph group, an article, a subcategory, or an Annex control. Aim for requirements that each carry one main obligation. Requirement ids take the form `<fw>:<ref-slug>`, for example `eu-ai-act:art-14` or `nist-ai-rmf:GOVERN-1.1`. Allowed characters after the colon: letters, digits, `.`, `_`, `-`, `(`, `)`. In an id, a hyphen joins the two ends of an unbroken range, and an underscore joins items that are not contiguous. For example, `mas-airg:4.10_4.12-4.13` covers paragraphs 4.10, 4.12, and 4.13, and not 4.11.

Definitions, scope statements, and purely procedural sections can be left out, or included and listed under `unmapped` with a reason.

## Relationship types

Read each as "the requirement is ... the canonical control".

| Type | Meaning | Test |
|---|---|---|
| `equivalent` | Same scope and intent. | Meeting one would meet the other. |
| `broader` | The requirement fully covers the control and goes beyond it. | Meeting the requirement meets the control, not the reverse. |
| `narrower` | The requirement covers only a subset or a specific case of the control. | Meeting the control meets the requirement, not the reverse. |
| `partial` | The scopes overlap, and each has elements the other lacks. | Neither fully satisfies the other. |
| `related` | Same topic, but the requirement does not itself call for the control. | Useful context only. Does not count as coverage. |

Map each requirement to every canonical control it materially touches, usually one to three. Do not pad with weak `related` links.

### Rules for applying the tests

These rules were set in adjudication on 19 December 2026. The reasoning is in [DECISIONS.md](DECISIONS.md).

1. **Judge one topic at a time (M1).** Apply the test to the part of the requirement that addresses the control's topic, not to the requirement as a whole. What else the requirement asks is carried by its other mappings. A requirement that asks for less than the control on that topic, and adds nothing on it, is `narrower`. Use `partial` only where the requirement adds something on the same topic that the control lacks.
2. **Parents and children (M2).** Where a framework has parent and child requirements, such as a MindForge Consideration and its Practices, judge the parent on its own statement. The children carry their own mappings. Where the children are not modelled as separate requirements, fold their text into the parent and say so in the framework notes.
3. **Risk descriptions (M3).** A text that describes a risk and prescribes nothing maps as `related` to the controls that mitigate it. A stronger type needs text, in the entry being modelled, that calls for the mitigation. Optional suggested actions elsewhere in the document do not count.
4. **Limited population (M4).** Where the content matches the control but applies only to some systems or firms, for example high-risk systems only, use `narrower`. If the requirement also adds something the control lacks, use `partial`.
5. **Graded wording (M5).** Whether a framework is binding is recorded in the framework's `nature` and in the summary, not in the relationship type. An expectation that is graded ("should consider", "where relevant", "as appropriate") is still a call, and is usually `narrower`. A measure that is only mentioned as an optional means or an example ("may be supported by", "can be used", "such as") is `related`. An `equivalent` or `broader` mapping that rests on qualified text is at most `medium` confidence.

## Confidence

| Level | Meaning |
|---|---|
| `high` | Explicit textual basis in a primary source that you checked. |
| `medium` | A reasonable reading that needs some interpretation, or the basis is secondary commentary. |
| `low` | Analogy or inference, or the requirement text is unverified. |

A mapping can be `high` only on a requirement whose `verification` is `primary`. The validator enforces this.

## Rationale

One sentence, 20 to 400 characters, that says why the relationship type fits. Name the specific overlap or the specific difference. Avoid restating the two titles.

## Style

- British English spelling, as in the control library.
- No em dashes. Use the Oxford comma.
- No employer or client information. Synthetic examples only.
- Quote YAML strings that contain a colon followed by a space, and quote all dates.

## Review

Leave `review_status` unset when drafting. An independent reviewer, who did not draft the mappings, sets it to `agreed` or `disputed`. Disputes are logged in `review/disputed.md`. They are resolved only by the maintainer, or by an adjudicator the maintainer appoints, who must not have drafted or reviewed the mapping. Each decision is recorded with its reason in `review/decisions.yaml` and applied by `scripts/apply-review.ts`. A dispute is never resolved by editing the data alone.
