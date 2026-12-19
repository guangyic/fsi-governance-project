// Pure builder for the generated bundle and its CSV exports.
// Used by scripts/build-data.ts (which does the file reading and writing) and by unit tests.
import type {
  ControlsFile,
  Crosswalk,
  Framework,
  FrameworkFile,
  Mapping,
  MappingsFile,
  Requirement,
  RequirementLink,
  RiskTaxonomy,
  RiskTaxonomyFile,
} from "./types";

export interface BuildInput {
  controls: ControlsFile;
  frameworks: { data: FrameworkFile }[];
  mappings: { data: MappingsFile }[];
  riskTaxonomies?: { data: RiskTaxonomyFile }[];
}

export const MAPPINGS_COLUMNS = [
  "framework_id",
  "framework_name",
  "framework_version",
  "framework_status",
  "requirement_id",
  "requirement_ref",
  "requirement_title",
  "control_id",
  "control_title",
  "control_domain",
  "relationship",
  "confidence",
  "review_status",
  "rationale",
  "requirement_verification",
  "source_url",
  "retrieved_on",
  "mapping_origin",
] as const;

export const CONTROLS_COLUMNS = [
  "control_id",
  "domain_id",
  "domain_name",
  "title",
  "summary",
  "applies_low",
  "applies_medium",
  "applies_high",
  "evidence_examples",
  "lifecycle_stages",
] as const;

export const FRAMEWORKS_COLUMNS = [
  "framework_id",
  "name",
  "short_name",
  "publisher",
  "jurisdiction",
  "version",
  "status",
  "status_note",
  "nature",
  "published_on",
  "effective_on",
  "content_policy",
  "fsi_lens",
  "requirement_count",
  "mapping_count",
  "source_url",
  "retrieved_on",
] as const;

export const REQUIREMENTS_COLUMNS = [
  "requirement_id",
  "framework_id",
  "ref",
  "section",
  "title",
  "summary",
  "verification",
  "source_url",
] as const;

export const REQUIREMENT_LINKS_COLUMNS = [
  "framework_id",
  "requirement_id",
  "requirement_ref",
  "requirement_title",
  "target_framework_id",
  "target_ref",
  "target_scope",
  "target_requirement_ids",
  "relationship",
  "confidence",
  "mapping_origin",
  "review_status",
  "rationale",
  "note",
  "source_locator",
  "source_url",
  "retrieved_on",
] as const;

export const RISKS_COLUMNS = [
  "taxonomy_id",
  "risk_id",
  "dimension_id",
  "dimension_name",
  "title",
  "summary",
  "lifecycle_stages",
  "abs_top_risk",
  "abs_top_risk_note",
  "verification",
  "source_url",
  "retrieved_on",
] as const;

export const RISK_CONTROL_MAPPINGS_COLUMNS = [
  "taxonomy_id",
  "risk_id",
  "risk_title",
  "control_id",
  "control_title",
  "rationale",
  "confidence",
  "mapping_origin",
  "review_status",
] as const;

/**
 * Builds the denormalised bundle. Frameworks are sorted by their position in `frameworkOrder`;
 * ids that are not listed sort after the listed ones, alphabetically.
 */
export function buildCrosswalk(raw: BuildInput, frameworkOrder: readonly string[] = []): Crosswalk {
  const order = (id: string) => {
    const i = frameworkOrder.indexOf(id);
    return i < 0 ? frameworkOrder.length : i;
  };
  const fwFiles = [...raw.frameworks].sort(
    (a, b) =>
      order(a.data.framework.id) - order(b.data.framework.id) ||
      a.data.framework.id.localeCompare(b.data.framework.id),
  );
  const mappingsByFw = new Map(raw.mappings.map((m) => [m.data.framework_id, m.data]));

  const frameworks: Framework[] = [];
  const requirements: Requirement[] = [];
  const mappings: Mapping[] = [];
  const unmapped: Crosswalk["unmapped"] = [];
  const requirement_links: RequirementLink[] = [];

  for (const { data } of fwFiles) {
    const fw = data.framework;
    const mf = mappingsByFw.get(fw.id);
    const reqSource = new Map<string, string>();
    for (const r of data.requirements) {
      const source_url = r.source_url ?? fw.source_url;
      reqSource.set(r.id, source_url);
      requirements.push({ ...r, framework_id: fw.id, source_url });
    }
    for (const m of mf?.mappings ?? []) {
      mappings.push({
        framework_id: fw.id,
        requirement_id: m.requirement_id,
        control_id: m.control_id,
        relationship: m.relationship,
        rationale: m.rationale,
        confidence: m.confidence,
        review_status: m.review_status ?? "unreviewed",
        source_url: m.source_url ?? reqSource.get(m.requirement_id) ?? fw.source_url,
        mapping_origin: m.mapping_origin ?? "analyst",
      });
    }
    for (const l of mf?.requirement_links ?? []) {
      requirement_links.push({
        framework_id: fw.id,
        requirement_id: l.requirement_id,
        target_framework_id: l.target_framework_id,
        target_ref: l.target_ref,
        target_scope: l.target_scope ?? "requirement",
        target_requirement_ids: l.target_requirement_ids ?? [],
        ...(l.relationship ? { relationship: l.relationship } : {}),
        ...(l.rationale ? { rationale: l.rationale } : {}),
        ...(l.confidence ? { confidence: l.confidence } : {}),
        mapping_origin: l.mapping_origin,
        ...(l.note ? { note: l.note } : {}),
        ...(l.source_locator ? { source_locator: l.source_locator } : {}),
        review_status: l.review_status ?? "unreviewed",
        source_url: l.source_url ?? reqSource.get(l.requirement_id) ?? fw.source_url,
      });
    }
    for (const u of mf?.unmapped ?? []) unmapped.push({ framework_id: fw.id, ...u });
    frameworks.push({
      ...fw,
      fsi_lens: fw.fsi_lens ?? false,
      requirement_count: data.requirements.length,
      mapping_count: mf?.mappings.length ?? 0,
    });
  }

  const risk_taxonomies: RiskTaxonomy[] = (raw.riskTaxonomies ?? []).map(({ data }) => {
    const { notes, discrepancies, ...taxonomy } = data.taxonomy;
    return {
      ...taxonomy,
      notes: notes ?? [],
      discrepancies: discrepancies ?? [],
      dimensions: data.dimensions,
      risks: data.risks.map((r) => ({
        ...r,
        source_url: r.source_url ?? taxonomy.source_url,
        mitigating_controls: r.mitigating_controls.map((c) => ({
          ...c,
          mapping_origin: c.mapping_origin ?? "analyst",
          review_status: c.review_status ?? "unreviewed",
        })),
      })),
    };
  });

  return {
    schema_version: raw.controls.schema_version,
    data_as_of:
      frameworks
        .map((f) => f.retrieved_on)
        .sort()
        .at(-1) ?? "",
    domains: raw.controls.domains,
    controls: raw.controls.controls,
    frameworks,
    requirements,
    mappings,
    unmapped,
    lifecycle_stages: raw.controls.lifecycle_stages ?? [],
    requirement_links,
    risk_taxonomies,
  };
}

export type CsvRow = Record<string, string | number | boolean | undefined>;

/** RFC 4180 style CSV: quotes fields that contain a comma, a quote, or a line break. */
export function toCsv(rows: CsvRow[], columns: readonly string[]): string {
  const cell = (v: CsvRow[string]) => {
    const s = v === undefined ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}

/** File name to file content for everything written to /dist. */
export function buildOutputFiles(crosswalk: Crosswalk): Record<string, string> {
  const { frameworks, requirements, mappings } = crosswalk;
  const fwById = new Map(frameworks.map((f) => [f.id, f]));
  const reqById = new Map(requirements.map((r) => [r.id, r]));
  const ctlById = new Map(crosswalk.controls.map((c) => [c.id, c]));
  const domainName = new Map(crosswalk.domains.map((d) => [d.id, d.name]));

  return {
    "crosswalk.json": JSON.stringify(crosswalk, null, 2) + "\n",
    "mappings.csv": toCsv(
      mappings.map((m) => {
        const f = fwById.get(m.framework_id)!;
        const r = reqById.get(m.requirement_id);
        const c = ctlById.get(m.control_id);
        return {
          framework_id: f.id,
          framework_name: f.name,
          framework_version: f.version,
          framework_status: f.status,
          requirement_id: m.requirement_id,
          requirement_ref: r?.ref,
          requirement_title: r?.title,
          control_id: m.control_id,
          control_title: c?.title,
          control_domain: c ? domainName.get(c.domain) : "",
          relationship: m.relationship,
          confidence: m.confidence,
          review_status: m.review_status,
          rationale: m.rationale,
          requirement_verification: r?.verification,
          source_url: m.source_url,
          retrieved_on: f.retrieved_on,
          mapping_origin: m.mapping_origin,
        };
      }),
      MAPPINGS_COLUMNS,
    ),
    "canonical_controls.csv": toCsv(
      crosswalk.controls.map((c) => ({
        control_id: c.id,
        domain_id: c.domain,
        domain_name: domainName.get(c.domain),
        title: c.title,
        summary: c.summary,
        applies_low: c.risk_tier_applicability.includes("low"),
        applies_medium: c.risk_tier_applicability.includes("medium"),
        applies_high: c.risk_tier_applicability.includes("high"),
        evidence_examples: c.evidence_examples.join(" | "),
        lifecycle_stages: (c.lifecycle_stages ?? []).join(" | "),
      })),
      CONTROLS_COLUMNS,
    ),
    "frameworks.csv": toCsv(
      frameworks.map((f) => ({
        framework_id: f.id,
        name: f.name,
        short_name: f.short_name,
        publisher: f.publisher,
        jurisdiction: f.jurisdiction,
        version: f.version,
        status: f.status,
        status_note: f.status_note,
        nature: f.nature,
        published_on: f.published_on,
        effective_on: f.effective_on,
        content_policy: f.content_policy,
        fsi_lens: f.fsi_lens,
        requirement_count: f.requirement_count,
        mapping_count: f.mapping_count,
        source_url: f.source_url,
        retrieved_on: f.retrieved_on,
      })),
      FRAMEWORKS_COLUMNS,
    ),
    "requirements.csv": toCsv(
      requirements.map((r) => ({
        requirement_id: r.id,
        framework_id: r.framework_id,
        ref: r.ref,
        section: r.section,
        title: r.title,
        summary: r.summary,
        verification: r.verification,
        source_url: r.source_url,
      })),
      REQUIREMENTS_COLUMNS,
    ),
    "requirement_links.csv": toCsv(
      crosswalk.requirement_links.map((l) => {
        const r = reqById.get(l.requirement_id);
        return {
          framework_id: l.framework_id,
          requirement_id: l.requirement_id,
          requirement_ref: r?.ref,
          requirement_title: r?.title,
          target_framework_id: l.target_framework_id,
          target_ref: l.target_ref,
          target_scope: l.target_scope,
          target_requirement_ids: l.target_requirement_ids.join(" | "),
          relationship: l.relationship,
          confidence: l.confidence,
          mapping_origin: l.mapping_origin,
          review_status: l.review_status,
          rationale: l.rationale,
          note: l.note,
          source_locator: l.source_locator,
          source_url: l.source_url,
          retrieved_on: fwById.get(l.framework_id)?.retrieved_on,
        };
      }),
      REQUIREMENT_LINKS_COLUMNS,
    ),
    "risks.csv": toCsv(
      crosswalk.risk_taxonomies.flatMap((t) => {
        const dimensionName = new Map(t.dimensions.map((d) => [d.id, d.name]));
        return t.risks.map((r) => ({
          taxonomy_id: t.id,
          risk_id: r.id,
          dimension_id: r.dimension,
          dimension_name: dimensionName.get(r.dimension),
          title: r.title,
          summary: r.summary,
          lifecycle_stages: r.lifecycle_stages.join(" | "),
          abs_top_risk: r.abs_top_risk,
          abs_top_risk_note: r.abs_top_risk_note,
          verification: r.verification,
          source_url: r.source_url,
          retrieved_on: t.retrieved_on,
        }));
      }),
      RISKS_COLUMNS,
    ),
    "risk_control_mappings.csv": toCsv(
      crosswalk.risk_taxonomies.flatMap((t) =>
        t.risks.flatMap((r) =>
          r.mitigating_controls.map((c) => ({
            taxonomy_id: t.id,
            risk_id: r.id,
            risk_title: r.title,
            control_id: c.control_id,
            control_title: ctlById.get(c.control_id)?.title,
            rationale: c.rationale,
            confidence: c.confidence,
            mapping_origin: c.mapping_origin,
            review_status: c.review_status,
          })),
        ),
      ),
      RISK_CONTROL_MAPPINGS_COLUMNS,
    ),
  };
}
