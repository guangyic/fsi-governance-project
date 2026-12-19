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

Since 2026-12-19 the validator also requires every data file to declare the same `schema_version` as the control library. The framework, mapping, and risk taxonomy files were brought to `1.1.0` to match. No schema file changed.

- `canonical-controls.schema.json`: new optional top-level `lifecycle_stages` list (the five MindForge lifecycle stages) and new optional `lifecycle_stages` tag on each control. Existing control fields (`id`, `domain`, `title`, `summary`, `risk_tier_applicability`, and `evidence_examples`) are unchanged.
- `mappings.schema.json`: new optional `mapping_origin` on each mapping (`official` or `analyst`; defaults to `analyst`). New optional `requirement_links` list for direct links between frameworks, used to import the mappings that MindForge publishes to FEAT principles and MAS guideline sections. `mappings` may now be empty.
- New `risk-taxonomy.schema.json` for `/data/risk-taxonomies/<taxonomy>.yaml`: dimensions, risks with lifecycle stages and the ABS top-risk tag, recorded source discrepancies, and mitigating canonical controls.
- `crosswalk.schema.json`: every mapping now carries a resolved `mapping_origin`. New top-level `lifecycle_stages`, `requirement_links`, and `risk_taxonomies`.
- CSVs: `mappings.csv` gains a `mapping_origin` column and `canonical_controls.csv` gains a `lifecycle_stages` column, both appended. New files `requirement_links.csv`, `risks.csv`, and `risk_control_mappings.csv`.
