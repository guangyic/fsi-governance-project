# Schema changelog

The schema is a contract shared with the AI use-case triage app (Project 2). Every change to a file in `/schema` or to the shape of `/dist/crosswalk.json` is recorded here. Versions follow semantic versioning: a major bump for a breaking change, a minor bump for an additive change, and a patch bump for a clarification.

## 1.0.0 (2026-12-18)

Initial version.

- `canonical-controls.schema.json`: domains and controls. Each control carries `id`, `domain`, `title`, `summary`, `risk_tier_applicability`, and `evidence_examples`.
- `framework.schema.json`: framework metadata (version, status, source URL, retrieval date) and requirements.
- `mappings.schema.json`: requirement to control mappings with `relationship`, `rationale`, and `confidence`.
- `crosswalk.schema.json`: the generated `/dist/crosswalk.json` bundle.
