# FSI AI Governance Crosswalk Explorer

An open crosswalk of AI governance frameworks relevant to Singapore financial services. It has two parts:

1. **A machine-readable dataset** that maps the requirements of each framework to a single library of canonical controls.
2. **A web explorer** on top of that dataset, built as a static site.

> **Not legal advice.** The mappings are analyst judgement, drafted with AI assistance. They are not endorsed by any regulator or standards body, and they do not show compliance with any framework. Check the source documents, and take professional advice, before relying on them.

## Why it exists

A bank or insurer in Singapore that uses AI answers to several frameworks at once: MAS principles and guidelines, national frameworks from IMDA, international standards, and, for groups with overseas exposure, regulation such as the EU AI Act. Each framework uses its own structure and vocabulary. Risk and governance teams end up re-deriving the same comparison in spreadsheets.

This project puts that comparison in the open, in a form that can be queried, challenged, and corrected:

- one **canonical control library** with stable identifiers, so that a single control such as an AI use-case inventory can be traced across every framework;
- **typed mappings**, each with a relationship type, a one-sentence rationale, a confidence level, and a source;
- a **record of disagreement**: mappings that an independent reviewer challenged are flagged, not quietly resolved.

## Frameworks in scope

| Id | Framework | Publisher |
|---|---|---|
| `mas-mindforge` | Project MindForge AI Risk Management Handbooks | MindForge Consortium, led by MAS |
| `mas-feat` | FEAT Principles | Monetary Authority of Singapore |
| `mas-veritas` | Veritas FEAT assessment methodology | Veritas Consortium, led by MAS |
| `mas-airg` | Guidelines on Artificial Intelligence Risk Management | Monetary Authority of Singapore |
| `imda-mgf-2e` | Model AI Governance Framework, Second Edition | IMDA and PDPC |
| `imda-mgf-genai` | Model AI Governance Framework for Generative AI | IMDA and AI Verify Foundation |
| `imda-mgf-agentic` | Model AI Governance Framework for Agentic AI | IMDA |
| `ai-verify` | AI Verify testing framework | IMDA and AI Verify Foundation |
| `nist-ai-rmf` | AI Risk Management Framework | NIST |
| `nist-ai-600-1` | Generative AI Profile | NIST |
| `iso-42001` | ISO/IEC 42001:2023 | ISO and IEC |
| `eu-ai-act` | Regulation (EU) 2024/1689 | European Union |
| `owasp-llm-top10` | Top 10 for LLM Applications (2026 edition) | OWASP |
| `hkma-ai` | Supervisory guidance and circulars on AI for authorized institutions | Hong Kong Monetary Authority |

The version, status (final, consultation, or superseded), official URL, and retrieval date of each framework are recorded in its file under `data/frameworks/` and shown in the explorer. Frameworks change, so treat the retrieval date as the limit of what the data knows.

The **FSI lens** preset filters the explorer to Project MindForge, MAS FEAT, MAS AIRG, NIST AI RMF, and ISO/IEC 42001. MindForge is the anchor of the lens and is listed first.

## Repository layout

```
data/
  canonical-controls.yaml      The canonical control library
  frameworks/<framework>.yaml  Requirements, version, status, source URL, retrieval date
  mappings/<framework>.yaml    Requirement to control mappings, and links between frameworks
  risk-taxonomies/<name>.yaml  Published risk taxonomies, mapped to mitigating controls
schema/                        JSON Schemas for all of the above, plus CHANGELOG.md
dist/                          Generated: crosswalk.json and CSVs
review/disputed.md             Mappings challenged by the independent reviewers
review/open-questions.md       Cross-cutting questions of method and sources to recheck
review/verdicts/<framework>.yaml  The reviewers' verdicts, from which disputed.md is generated
docs/MAPPING_GUIDE.md          The standard for drafting and reviewing mappings
docs/RESEARCH_BRIEF.md, docs/REVIEW_BRIEF.md  The briefs given to the drafting and review agents
scripts/                       validate.ts, build-data.ts, and apply-review.ts
app/, components/, lib/        The web explorer (Next.js)
tests/, e2e/                   Vitest unit tests and Playwright smoke tests
fixtures/                      Synthetic dataset for tests and development
```

## Data model

### Canonical controls

Each control in `data/canonical-controls.yaml` carries:

| Field | Meaning |
|---|---|
| `id` | Stable identifier, for example `CC-INV-01`. Never renumbered or reused. |
| `domain` | One of ten domains, listed below. |
| `title`, `summary` | What the control is. |
| `risk_tier_applicability` | The tiers of AI use case (`low`, `medium`, `high`) at which the control is normally expected. The three-tier scale is illustrative. |
| `evidence_examples` | Synthetic examples of artefacts that would evidence the control. |
| `lifecycle_stages` | Optional. The MindForge lifecycle stages at which the control mainly operates. Enterprise-level controls carry no stage. |

Domains: governance and accountability; inventory and risk tiering; data management; fairness; transparency and explainability; human oversight; robustness, security, and testing; third-party AI; monitoring and incidents; and agentic AI.

### Mappings

Each mapping links one framework requirement to one canonical control and carries:

- a **relationship type**, read as "the requirement is ... the canonical control":

  | Type | Meaning |
  |---|---|
  | `equivalent` | Same scope and intent. |
  | `broader` | The requirement fully covers the control and goes beyond it. |
  | `narrower` | The requirement covers only a subset or a specific case of the control. |
  | `partial` | The scopes overlap, and each has elements the other lacks. |
  | `related` | Same topic, but the requirement does not itself call for the control. Does not count as coverage. |

- a one-sentence **rationale**;
- a **confidence level**: `high` (explicit basis in a primary source that was checked), `medium` (a reasonable reading that needs interpretation, or based on secondary commentary), or `low` (analogy or inference, or the requirement text was not verified);
- a **review status**: `unreviewed`, `agreed`, or `disputed`;
- a **mapping origin**: `official` (published by the framework's own authors and imported as stated) or `analyst` (this project's judgement).

### Links between frameworks

Some frameworks publish their own mappings to other frameworks. MindForge maps its Considerations to FEAT principles and to sections of the MAS guidelines. These are imported as `requirement_links` with `mapping_origin: official`, exactly as published. MindForge's mapping was written against the November 2025 consultation version of the MAS guidelines; each link points to the corresponding section of the final Guidelines, and keeps the consultation reference as a note.

### Risk taxonomy

`data/risk-taxonomies/mindforge.yaml` holds the MindForge risk taxonomy: seven dimensions, each risk with an identifier, its lifecycle stages, and whether it carries the Association of Banks in Singapore top-risk tag. Each risk is mapped to the canonical controls that mitigate it. Where the source documents disagree with each other, the disagreement is recorded in the data and not smoothed over.

### Lifecycle stages

Canonical controls can be tagged with the five MindForge lifecycle stages: use case context and design; data acquisition and processing; onboarding, build, and review; deployment; and usage, monitoring, and change management. The stage names come from MindForge. The tags on controls are analyst judgement.

Each requirement also records how it was verified: `primary` (checked against the publisher's own text), `secondary` (checked against commentary only), or `unverified`.

### Schema stability

The schema is a contract shared with a companion project, an AI use-case triage app, which consumes `risk_tier_applicability` and `evidence_examples`. Changes are recorded in [`schema/CHANGELOG.md`](schema/CHANGELOG.md) and follow semantic versioning.

### Generated files

`npm run build:data` writes these to `dist/`:

| File | Contents |
|---|---|
| `crosswalk.json` | Everything in one bundle. |
| `mappings.csv` | One row per mapping, denormalised with framework, requirement, and control fields. |
| `canonical_controls.csv` | One row per control. |
| `frameworks.csv` | One row per framework. |
| `requirements.csv` | One row per requirement. |
| `requirement_links.csv` | One row per link between frameworks. |
| `risks.csv` | One row per risk in a risk taxonomy. |
| `risk_control_mappings.csv` | One row per risk and mitigating control pair. |

The CSVs use snake_case column names and load directly into BigQuery or Google Sheets. For example:

```sql
-- Canonical controls that MAS AIRG covers and ISO/IEC 42001 does not
SELECT control_id, control_title
FROM `my_project.crosswalk.mappings`
WHERE relationship != 'related'
GROUP BY control_id, control_title
HAVING COUNTIF(framework_id = 'mas-airg') > 0
   AND COUNTIF(framework_id = 'iso-42001') = 0
ORDER BY control_id;
```

## Methodology

1. **Canonical control library first.** The library was drafted before any mapping, so that frameworks are compared against a neutral set of controls and not against each other.
2. **Verification of each framework.** For every framework, the current version, status, and official URL were checked on the publisher's site, and the retrieval date was recorded. Where a primary source could not be read, the requirement is marked `secondary` or `unverified`.
3. **Drafting.** Requirements and mappings were drafted by AI research agents, one per framework or small group of frameworks, working to [`docs/MAPPING_GUIDE.md`](docs/MAPPING_GUIDE.md).
4. **Independent review.** Separate AI reviewers that did not draft the mappings challenged the relationship type and confidence of each one. Every disagreement is logged in [`review/disputed.md`](review/disputed.md) and flagged in the explorer, including any analyst mapping that contradicts an official mapping. Disputes are adjudicated by the maintainer and are never resolved silently.
5. **Validation.** `npm run validate` checks every file against its JSON Schema, flags orphan and duplicate identifiers, and confirms that every mapping has a rationale and resolves to a source with a retrieval date. It runs in CI.

**Copyright.** Summaries are paraphrased, with links to the source, and quote at most a short phrase. ISO/IEC 42001 is a paid standard, so the dataset stores only clause and control identifiers, short titles, and our own one-line summaries.

**Coverage and gap analysis.** A framework's coverage of a control is the strength of its strongest mapping: `equivalent` and `broader` count as full, `partial` and `narrower` count as partial, and `related` does not count. The gap analysis takes each requirement of the target framework and checks whether the baseline framework covers the controls it maps to. These figures are indicative: frameworks differ in granularity, and coverage of a control is not compliance.

**Known limitations.** Mappings are judgement calls. AI-assisted drafting can contain errors, including in clause references. Frameworks are amended and replaced. The explorer's methodology page lists the limitations in full.

## Running it

Requires Node.js 22.

```bash
npm install
npm run validate      # check the dataset
npm run build:data    # generate dist/ and the site's download files
npm run dev           # run the explorer locally
npm run build         # validate, build data, and produce the static export in out/
npm test              # Vitest unit tests
npm run test:e2e      # Playwright smoke and accessibility tests (run npm run build first)
```

The explorer is a static export and can be hosted on Vercel or any static host.

## How to contribute

Corrections are welcome, especially from practitioners who work with these frameworks.

- **Challenge a mapping.** Open an issue that names the requirement id and control id, says what relationship type or confidence you would assign, and cites the source text that supports it.
- **Report a stale framework.** If a framework has been updated, finalised, or superseded, open an issue with the official link.
- **Propose a change by pull request.** Read [`docs/MAPPING_GUIDE.md`](docs/MAPPING_GUIDE.md), edit the YAML under `data/`, run `npm run validate` and `npm test`, and explain your reasoning in the pull request. Keep summaries in your own words and never paste source text in bulk.
- **Add a framework.** Add `data/frameworks/<id>.yaml` and `data/mappings/<id>.yaml`, following the schemas in `schema/`.
- **Canonical controls.** Control identifiers are stable. Propose new controls or changes in an issue first, because other projects depend on the library.

Ground rules: no employer, client, or confidential information; synthetic examples only; and no secrets in commits.

## Design decisions

_This section is for the maintainer to complete._

### Why a canonical control library instead of pairwise mappings

_To be written._

### How the canonical controls and domains were chosen

_To be written._

### Choice of relationship types and confidence levels

_To be written._

### Requirement granularity for each framework

_To be written._

### Use of AI agents for drafting and review, and how disputes are adjudicated

_To be written._

### Handling of paywalled and copyrighted sources

_To be written._

### What was left out of scope, and why

_To be written._

## Licence

- **Code** (the explorer, scripts, and tests): MIT. See [`LICENSE`](LICENSE).
- **Data** (everything under `data/`, `dist/`, `schema/`, `review/`, and `fixtures/`): Creative Commons Attribution 4.0 International (CC BY 4.0). See [`LICENSE-DATA`](LICENSE-DATA).

The framework documents themselves belong to their publishers. This dataset holds only paraphrased summaries, identifiers, and short titles, with links to the sources.
