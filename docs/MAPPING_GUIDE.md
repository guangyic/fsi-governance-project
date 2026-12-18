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

Choose the level at which a practitioner would cite the framework: a principle, a numbered paragraph group, an article, a subcategory, or an Annex control. Aim for requirements that each carry one main obligation. Requirement ids take the form `<fw>:<ref-slug>`, for example `eu-ai-act:art-14` or `nist-ai-rmf:GOVERN-1.1`. Allowed characters after the colon: letters, digits, `.`, `_`, `-`, `(`, `)`.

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

## Confidence

| Level | Meaning |
|---|---|
| `high` | Explicit textual basis in a primary source that you checked. |
| `medium` | A reasonable reading that needs some interpretation, or the basis is secondary commentary. |
| `low` | Analogy or inference, or the requirement text is unverified. |

A mapping on an `unverified` requirement cannot be `high`.

## Rationale

One sentence, 20 to 400 characters, that says why the relationship type fits. Name the specific overlap or the specific difference. Avoid restating the two titles.

## Style

- British English spelling, as in the control library.
- No em dashes. Use the Oxford comma.
- No employer or client information. Synthetic examples only.
- Quote YAML strings that contain a colon followed by a space, and quote all dates.

## Review

Leave `review_status` unset when drafting. An independent reviewer, who did not draft the mappings, sets it to `agreed` or `disputed`. Disputes are logged in `review/disputed.md` and are resolved only by the maintainer.
