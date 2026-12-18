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
 *  7. ids-and-titles-only frameworks keep summaries to one short line.
 *  8. No em dashes in data text.
 * Warnings (do not fail the build): canonical controls with no mappings, frameworks without mappings.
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
  } else if (Array.isArray(value)) value.forEach((v, i) => noEmDash(v, `${where}[${i}]`));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) noEmDash(v, `${where}.${k}`);
}

const raw = loadRaw(dataDir);
const controlsFile = join(dataDir, "canonical-controls.yaml");

// 1 and 2: controls
const controlIds = new Set<string>();
if (check(vControls, raw.controls, controlsFile)) {
  const domainIds = new Set<string>();
  for (const d of raw.controls.domains) {
    if (domainIds.has(d.id)) err(`${controlsFile}: duplicate domain id ${d.id}`);
    domainIds.add(d.id);
  }
  for (const c of raw.controls.controls) {
    if (controlIds.has(c.id)) err(`${controlsFile}: duplicate control id ${c.id}`);
    controlIds.add(c.id);
    if (!domainIds.has(c.domain)) err(`${controlsFile}: ${c.id} uses unknown domain "${c.domain}"`);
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
const mappedControls = new Set<string>();
const frameworksWithMappings = new Set<string>();
for (const { file, data } of raw.mappings) {
  if (!check(vMappings, data, file)) continue;
  const fwId = data.framework_id;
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
    covered.add(m.requirement_id);
    mappedControls.add(m.control_id);
  }
  for (const u of data.unmapped ?? []) {
    if (!reqById.has(u.requirement_id)) err(`${file}: unmapped entry ${u.requirement_id} is not in framework ${fwId}`);
    if (covered.has(u.requirement_id)) err(`${file}: ${u.requirement_id} is both mapped and listed as unmapped`);
    covered.add(u.requirement_id);
  }
  for (const r of fw.requirements)
    if (!covered.has(r.id)) err(`${file}: requirement ${r.id} has no mapping and is not listed under unmapped`);
  noEmDash(data, file);
}

for (const id of frameworks.keys())
  if (!frameworksWithMappings.has(id)) warn(`framework ${id} has no mappings file`);
for (const id of controlIds) if (!mappedControls.has(id)) warn(`control ${id} has no mappings from any framework`);

for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`error: ${e}`);
  console.error(`\nValidation failed: ${errors.length} error(s), ${warnings.length} warning(s).`);
  process.exit(1);
}
const mappingCount = raw.mappings.reduce((n, m) => n + (m.data.mappings?.length ?? 0), 0);
console.log(
  `Validation passed: ${controlIds.size} controls, ${frameworks.size} frameworks, ${requirementIds.size} requirements, ${mappingCount} mappings, ${warnings.length} warning(s).`,
);
