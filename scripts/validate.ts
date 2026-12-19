/**
 * Validates the crosswalk dataset.
 *
 *   tsx scripts/validate.ts [--data-dir data]
 *
 * Checks:
 *  1. Every file is valid against its JSON Schema.
 *  2. Control ids are unique, and every control belongs to a declared domain.
 *  3. Framework ids match file names; requirement ids are unique and prefixed with the framework id.
 *  4. Every mapping points to an existing requirement and control (no orphans),
 *     has a rationale, and resolves to an https source with a retrieval date.
 *  5. No duplicate requirement and control pairs.
 *  6. Every requirement is either mapped or listed under `unmapped` with a reason.
 *     A framework with requirements but no mappings file fails this check.
 *  7. ids-and-titles-only frameworks keep summaries to one short line.
 *  8. No em dashes, line breaks, or leading or trailing whitespace in data text
 *     (line breaks would produce multi-line CSV cells).
 *  9. Lifecycle stage ids are unique, and stage tags on controls and risks use declared ids.
 * 10. Requirement links point to another, existing framework and, where given, existing
 *     requirements, and are not duplicated. Official links say where they are published
 *     (source_locator or source_url); official mappings carry a source_url.
 * 11. Risk taxonomies are schema-valid, risk ids are unique, dimensions are declared,
 *     and every mitigating control exists.
 * 12. A mapping can have high confidence only on a requirement marked verification: primary.
 * 13. Every file declares the same schema_version as the control library.
 * Warnings (do not fail the build): canonical controls with no mappings.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { argValue, loadRaw, stem } from "./load";

const dataDir = argValue("--data-dir", "data");
const errors: string[] = [];
const warnings: string[] = [];
const err = (m: string) => errors.push(m);
const warn = (m: string) => warnings.push(m);

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const schema = (name: string) => ajv.compile(JSON.parse(readFileSync(join("schema", name), "utf8")));
const vControls = schema("canonical-controls.schema.json");
const vFramework = schema("framework.schema.json");
const vMappings = schema("mappings.schema.json");
const vTaxonomy = schema("risk-taxonomy.schema.json");

function check(validate: ReturnType<typeof schema>, data: unknown, file: string) {
  if (!validate(data)) {
    for (const e of validate.errors ?? []) err(`${file}: schema: ${e.instancePath || "/"} ${e.message}`);
    return false;
  }
  return true;
}

function noEmDash(value: unknown, where: string) {
  if (typeof value === "string") {
    if (value.includes("\u2014")) err(`${where}: contains an em dash`);
    if (/[\r\n]/.test(value)) err(`${where}: contains a line break`);
    else if (value !== value.trim()) err(`${where}: has leading or trailing whitespace`);
  } else if (Array.isArray(value)) value.forEach((v, i) => noEmDash(v, `${where}[${i}]`));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) noEmDash(v, `${where}.${k}`);
}

const raw = loadRaw(dataDir);
const controlsFile = join(dataDir, "canonical-controls.yaml");

// 1 and 2: controls
const controlIds = new Set<string>();
const stageIds = new Set<string>();
const schemaVersion = raw.controls.schema_version;
const sameVersion = (v: string, file: string) => {
  if (v !== schemaVersion) err(`${file}: schema_version ${v} differs from the control library's ${schemaVersion}`);
};
if (check(vControls, raw.controls, controlsFile)) {
  for (const s of raw.controls.lifecycle_stages ?? []) {
    if (stageIds.has(s.id)) err(`${controlsFile}: duplicate lifecycle stage id ${s.id}`);
    stageIds.add(s.id);
  }
  const domainIds = new Set<string>();
  for (const d of raw.controls.domains) {
    if (domainIds.has(d.id)) err(`${controlsFile}: duplicate domain id ${d.id}`);
    domainIds.add(d.id);
  }
  for (const c of raw.controls.controls) {
    if (controlIds.has(c.id)) err(`${controlsFile}: duplicate control id ${c.id}`);
    controlIds.add(c.id);
    if (!domainIds.has(c.domain)) err(`${controlsFile}: ${c.id} uses unknown domain "${c.domain}"`);
    for (const s of c.lifecycle_stages ?? [])
      if (!stageIds.has(s)) err(`${controlsFile}: ${c.id} uses unknown lifecycle stage "${s}"`);
  }
  for (const d of domainIds)
    if (!raw.controls.controls.some((c) => c.domain === d)) warn(`${controlsFile}: domain ${d} has no controls`);
  noEmDash(raw.controls, controlsFile);
}

// 3: frameworks
const requirementIds = new Map<string, string>(); // requirement id -> framework id
const frameworks = new Map<string, (typeof raw.frameworks)[number]["data"]>();
for (const { file, data } of raw.frameworks) {
  if (!check(vFramework, data, file)) continue;
  const fw = data.framework;
  sameVersion(data.schema_version, file);
  if (fw.id !== stem(file)) err(`${file}: framework.id "${fw.id}" does not match the file name`);
  if (frameworks.has(fw.id)) err(`${file}: duplicate framework id ${fw.id}`);
  frameworks.set(fw.id, data);
  if (Number.isNaN(Date.parse(fw.retrieved_on))) err(`${file}: retrieved_on is not a date`);
  for (const r of data.requirements) {
    if (!r.id.startsWith(`${fw.id}:`)) err(`${file}: requirement ${r.id} must start with "${fw.id}:"`);
    if (requirementIds.has(r.id)) err(`${file}: duplicate requirement id ${r.id}`);
    requirementIds.set(r.id, fw.id);
    if (fw.content_policy === "ids-and-titles-only" && r.summary.length > 200)
      err(`${file}: ${r.id} summary exceeds 200 characters for an ids-and-titles-only framework`);
  }
  noEmDash(data, file);
}

// 4 to 6: mappings
const pendingLinks: { at: string; target: string; ids: string[] }[] = [];
const mappedControls = new Set<string>();
const frameworksWithMappings = new Set<string>();
for (const { file, data } of raw.mappings) {
  if (!check(vMappings, data, file)) continue;
  const fwId = data.framework_id;
  sameVersion(data.schema_version, file);
  if (fwId !== stem(file)) err(`${file}: framework_id "${fwId}" does not match the file name`);
  const fw = frameworks.get(fwId);
  if (!fw) {
    err(`${file}: no framework file for "${fwId}"`);
    continue;
  }
  frameworksWithMappings.add(fwId);
  const reqById = new Map(fw.requirements.map((r) => [r.id, r]));
  const pairs = new Set<string>();
  const covered = new Set<string>();
  for (const [i, m] of data.mappings.entries()) {
    const at = `${file}: mappings[${i}] (${m.requirement_id} -> ${m.control_id})`;
    const req = reqById.get(m.requirement_id);
    if (!req) err(`${at}: orphan requirement id, not found in framework ${fwId}`);
    if (!controlIds.has(m.control_id)) err(`${at}: orphan control id, not found in the canonical library`);
    const pair = `${m.requirement_id}|${m.control_id}`;
    if (pairs.has(pair)) err(`${at}: duplicate mapping`);
    pairs.add(pair);
    if (!m.rationale || m.rationale.trim().length < 20) err(`${at}: missing or too short rationale`);
    const source = m.source_url ?? req?.source_url ?? fw.framework.source_url;
    if (!source || !source.startsWith("https://")) err(`${at}: does not resolve to an https source`);
    if (m.mapping_origin === "official" && !m.source_url)
      err(`${at}: an official mapping must cite where it is published (source_url)`);
    if (req && req.verification !== "primary" && m.confidence === "high")
      err(`${at}: high confidence needs a requirement verified against the primary source (this one is ${req.verification})`);
    covered.add(m.requirement_id);
    mappedControls.add(m.control_id);
  }
  const linkKeys = new Set<string>();
  for (const [i, l] of (data.requirement_links ?? []).entries()) {
    const at = `${file}: requirement_links[${i}] (${l.requirement_id} -> ${l.target_framework_id} ${l.target_ref})`;
    const linkKey = `${l.requirement_id}|${l.target_framework_id}|${l.target_ref}`;
    if (linkKeys.has(linkKey)) err(`${at}: duplicate link`);
    linkKeys.add(linkKey);
    if (l.target_framework_id === fwId) err(`${at}: a link must point to another framework`);
    if (!reqById.has(l.requirement_id)) err(`${at}: orphan requirement id, not found in framework ${fwId}`);
    pendingLinks.push({ at, target: l.target_framework_id, ids: l.target_requirement_ids ?? [] });
    if (l.mapping_origin === "official" && !l.source_locator && !l.source_url)
      err(`${at}: an official link must say where it is published (source_locator or source_url)`);
    if (l.mapping_origin === "analyst" && (!l.relationship || !l.rationale || !l.confidence))
      err(`${at}: an analyst link needs relationship, rationale, and confidence`);
  }
  const unmappedIds = new Set<string>();
  for (const u of data.unmapped ?? []) {
    if (!reqById.has(u.requirement_id)) err(`${file}: unmapped entry ${u.requirement_id} is not in framework ${fwId}`);
    if (unmappedIds.has(u.requirement_id)) err(`${file}: ${u.requirement_id} is listed under unmapped more than once`);
    else if (covered.has(u.requirement_id)) err(`${file}: ${u.requirement_id} is both mapped and listed as unmapped`);
    unmappedIds.add(u.requirement_id);
    covered.add(u.requirement_id);
  }
  for (const r of fw.requirements)
    if (!covered.has(r.id)) err(`${file}: requirement ${r.id} has no mapping and is not listed under unmapped`);
  noEmDash(data, file);
}

// 10: link targets, checked once all frameworks are loaded
for (const l of pendingLinks) {
  if (!frameworks.has(l.target)) err(`${l.at}: target framework "${l.target}" does not exist`);
  for (const id of l.ids)
    if (requirementIds.get(id) !== l.target) err(`${l.at}: target requirement ${id} is not in framework ${l.target}`);
}

// 11: risk taxonomies
let riskCount = 0;
const riskIds = new Set<string>();
for (const { file, data } of raw.riskTaxonomies) {
  if (!check(vTaxonomy, data, file)) continue;
  sameVersion(data.schema_version, file);
  if (data.taxonomy.id !== stem(file)) err(`${file}: taxonomy.id "${data.taxonomy.id}" does not match the file name`);
  if (!frameworks.has(data.taxonomy.framework_id))
    err(`${file}: framework "${data.taxonomy.framework_id}" does not exist`);
  const dims = new Set(data.dimensions.map((d) => d.id));
  for (const r of data.risks) {
    riskCount++;
    if (riskIds.has(r.id)) err(`${file}: duplicate risk id ${r.id}`);
    riskIds.add(r.id);
    if (!dims.has(r.dimension)) err(`${file}: ${r.id} uses unknown dimension "${r.dimension}"`);
    for (const s of r.lifecycle_stages) if (!stageIds.has(s)) err(`${file}: ${r.id} uses unknown lifecycle stage "${s}"`);
    const seen = new Set<string>();
    for (const m of r.mitigating_controls) {
      if (!controlIds.has(m.control_id)) err(`${file}: ${r.id} -> ${m.control_id}: orphan control id`);
      if (seen.has(m.control_id)) err(`${file}: ${r.id} -> ${m.control_id}: duplicate mapping`);
      seen.add(m.control_id);
    }
    if (!r.mitigating_controls.length) warn(`${file}: risk ${r.id} has no mitigating controls`);
  }
  noEmDash(data, file);
}

for (const [id, fw] of frameworks)
  if (!frameworksWithMappings.has(id) && fw.requirements.length)
    err(`framework ${id} has no mappings file: its ${fw.requirements.length} requirement(s) are neither mapped nor listed under unmapped`);
for (const id of controlIds) if (!mappedControls.has(id)) warn(`control ${id} has no mappings from any framework`);

for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`error: ${e}`);
  console.error(`\nValidation failed: ${errors.length} error(s), ${warnings.length} warning(s).`);
  process.exit(1);
}
const mappingCount = raw.mappings.reduce((n, m) => n + (m.data.mappings?.length ?? 0), 0);
console.log(
  `Validation passed: ${controlIds.size} controls, ${frameworks.size} frameworks, ${requirementIds.size} requirements, ${mappingCount} mappings, ${riskCount} risks, ${warnings.length} warning(s).`,
);
