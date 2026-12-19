# Schema changelog

The schema is a contract shared with a companion AI use-case triage app. Every change to a file in `/schema` or to the shape of `/dist/crosswalk.json` is recorded here. Versions follow semantic versioning: a major bump for a breaking change, a minor bump for an additive change, and a patch bump for a clarification.

## 1.0.0 (2026-12-18)

Initial version.

- `canonical-controls.schema.json`: domains and controls. Each control carries `id`, `domain`, `title`, `summary`, `risk_tier_applicability`, and `evidence_examples`.
- `framework.schema.json`: framework metadata (version, status, source URL, and retrieval date) and requirements.
- `mappings.schema.json`: requirement to control mappings with `relationship`, `rationale`, and `confidence`.
- `crosswalk.schema.json`: the generated `/dist/crosswalk.json` bundle.

## 1.1.0 (2026-12-18)

Additive only. No existing field was changed or removed, so consumers of 1.0.0 that ignore unknown fields keep working.

Correction (2026-12-19): the 1.0.0 schema files set `additionalProperties: false` on the bundle, on each mapping, and on the control library. A consumer that validates 1.1.0 data strictly against the 1.0.0 schema files will therefore reject it, because of the new fields listed below. Validate against the schema files that ship with the data, or ignore unknown fields.

Since 2026-12-19 the validator also requires every data file to declare the same `schema_version` as the control library. The framework, mapping, and risk taxonomy files were brought to `1.1.0` to match. No field was added, changed, or removed. Two descriptions in the schema files were reworded on that date: the note "Defaults to analyst." was removed from the link `mapping_origin` in `mappings.schema.json`, because that field is required on a link, and a reference to the consuming project was reworded in `canonical-controls.schema.json`. (An earlier version of this entry said that no schema file changed, which was wrong.)

- `canonical-controls.schema.json`: new optional top-level `lifecycle_stages` list (the five MindForge lifecycle stages) and new optional `lifecycle_stages` tag on each control. Existing control fields (`id`, `domain`, `title`, `summary`, `risk_tier_applicability`, and `evidence_examples`) are unchanged.
- `mappings.schema.json`: new optional `mapping_origin` on each mapping (`official` or `analyst`; defaults to `analyst`). New optional `requirement_links` list for direct links between frameworks, used to import the mappings that MindForge publishes to FEAT principles and MAS guideline sections. `mappings` may now be empty.
- New `risk-taxonomy.schema.json` for `/data/risk-taxonomies/<taxonomy>.yaml`: dimensions, risks with lifecycle stages and the ABS top-risk tag, recorded source discrepancies, and mitigating canonical controls.
- `crosswalk.schema.json`: every mapping now carries a resolved `mapping_origin`. New top-level `lifecycle_stages`, `requirement_links`, and `risk_taxonomies`.
- CSVs: `mappings.csv` gains a `mapping_origin` column and `canonical_controls.csv` gains a `lifecycle_stages` column, both appended. New files `requirement_links.csv`, `risks.csv`, and `risk_control_mappings.csv`.

## 1.2.0 (2026-12-19)

Additive in the schema. No field was changed or removed, and the canonical control fields (`id`, `domain`, `title`, `summary`, `risk_tier_applicability`, and `evidence_examples`) are untouched. All data files now declare `1.2.0`.

Schema changes:

- `mappings.schema.json`: new optional `target_scope` on each requirement link (`requirement`, `section`, or `framework`; defaults to `requirement`). It records how precise the source's own citation is, so that a link MindForge makes to a whole section of the MAS guidelines is not read as a link to each paragraph under it.
- `crosswalk.schema.json`: every requirement link now carries a resolved `target_scope`, and the field is required in the bundle.
- CSVs: `requirement_links.csv` gains a `target_scope` column after `target_ref`. Consumers that read columns by position, and not by name, need to adjust.

Data changes that a consumer may notice. These are not schema changes, but they alter ids and values:

- Five MAS AIRG requirement ids were renamed, because they read as unbroken ranges and were not. In an id, a hyphen now always joins the ends of an unbroken range and an underscore joins items that are not contiguous: `mas-airg:1.5-2.2` is now `mas-airg:1.5-1.6_2.1-2.2`, `mas-airg:4.10-4.13` is now `mas-airg:4.10_4.12-4.13`, `mas-airg:5.4(a)-(c)` is now `mas-airg:5.4_5.4(a)_5.4(c)`, `mas-airg:5.11(c)-(e)` is now `mas-airg:5.11(c)_5.11(e)`, and `mas-airg:5.23(c)-(e)` is now `mas-airg:5.23(c)_5.23(e)`. No canonical control id changed.
- The review disputes were adjudicated. 168 mappings changed type, confidence, or rationale, 2 were removed, 28 were added, and 12 agreed mappings were retyped for consistency, so coverage figures differ from the previous release. No mapping now has `review_status: disputed`. The record is in `review/decisions.yaml` and `docs/DECISIONS.md`.
- The validator now allows `high` confidence only on a requirement whose `verification` is `primary`. The published data already met this rule.
- The gap analysis in the explorer is stricter: a target requirement is "covered" only where it is `equivalent` or `narrower` to each control it maps to. This is a change in `lib/crosswalk.ts`, not in the data.
