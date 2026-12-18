/**
 * Builds the generated bundle from the YAML sources.
 *
 *   tsx scripts/build-data.ts [--data-dir data] [--out-dir dist]
 *
 * Writes crosswalk.json plus BigQuery-friendly CSVs (snake_case columns, one row per record;
 * mappings.csv has one row per mapping). When writing to dist, also copies the files to
 * public/data so the static site can serve them as downloads.
 */
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { argValue, loadRaw, FRAMEWORK_ORDER } from "./load";
import type { Crosswalk, Framework, Mapping, Requirement } from "../lib/types";

const dataDir = argValue("--data-dir", "data");
const outDir = argValue("--out-dir", "dist");
const raw = loadRaw(dataDir);

const order = (id: string) => {
  const i = FRAMEWORK_ORDER.indexOf(id);
  return i < 0 ? FRAMEWORK_ORDER.length : i;
};
const fwFiles = [...raw.frameworks].sort(
  (a, b) => order(a.data.framework.id) - order(b.data.framework.id) || a.data.framework.id.localeCompare(b.data.framework.id),
);
const mappingsByFw = new Map(raw.mappings.map((m) => [m.data.framework_id, m.data]));

const frameworks: Framework[] = [];
const requirements: Requirement[] = [];
const mappings: Mapping[] = [];
const unmapped: Crosswalk["unmapped"] = [];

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

const crosswalk: Crosswalk = {
  schema_version: raw.controls.schema_version,
  data_as_of: frameworks.map((f) => f.retrieved_on).sort().at(-1) ?? "",
  domains: raw.controls.domains,
  controls: raw.controls.controls,
  frameworks,
  requirements,
  mappings,
  unmapped,
};

// ---- CSV helpers
type Row = Record<string, string | number | boolean | undefined>;
function toCsv(rows: Row[], columns: string[]): string {
  const cell = (v: Row[string]) => {
    const s = v === undefined ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}

const fwById = new Map(frameworks.map((f) => [f.id, f]));
const reqById = new Map(requirements.map((r) => [r.id, r]));
const ctlById = new Map(crosswalk.controls.map((c) => [c.id, c]));
const domainName = new Map(crosswalk.domains.map((d) => [d.id, d.name]));

const files: Record<string, string> = {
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
      };
    }),
    ["framework_id", "framework_name", "framework_version", "framework_status", "requirement_id", "requirement_ref", "requirement_title", "control_id", "control_title", "control_domain", "relationship", "confidence", "review_status", "rationale", "requirement_verification", "source_url", "retrieved_on"],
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
    })),
    ["control_id", "domain_id", "domain_name", "title", "summary", "applies_low", "applies_medium", "applies_high", "evidence_examples"],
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
    ["framework_id", "name", "short_name", "publisher", "jurisdiction", "version", "status", "status_note", "nature", "published_on", "effective_on", "content_policy", "fsi_lens", "requirement_count", "mapping_count", "source_url", "retrieved_on"],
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
    ["requirement_id", "framework_id", "ref", "section", "title", "summary", "verification", "source_url"],
  ),
};

const targets = outDir === "dist" ? [outDir, join("public", "data")] : [outDir];
for (const dir of targets) {
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
}
console.log(
  `Built ${Object.keys(files).length} files in ${targets.join(" and ")}: ${frameworks.length} frameworks, ${requirements.length} requirements, ${mappings.length} mappings.`,
);
