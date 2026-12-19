// Runs scripts/validate.ts against mutated copies of the synthetic fixture dataset, to prove that
// each rule fails on the input it is meant to catch. Also checks the committed bundle against its schema.
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { afterAll, describe, expect, it } from "vitest";

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Copies the fixture data, applies edits (file -> transform), and runs the validator on the copy. */
function validateWith(edits: Record<string, ((text: string) => string) | null>) {
  const dir = mkdtempSync(join(tmpdir(), "crosswalk-validate-"));
  dirs.push(dir);
  cpSync(join("fixtures", "data"), dir, { recursive: true });
  for (const [file, edit] of Object.entries(edits)) {
    const path = join(dir, file);
    if (edit === null) rmSync(path);
    else {
      const before = readFileSync(path, "utf8");
      const after = edit(before);
      if (after === before) throw new Error(`edit to ${file} changed nothing`);
      writeFileSync(path, after);
    }
  }
  const run = spawnSync("npx", ["tsx", "scripts/validate.ts", "--data-dir", dir], { encoding: "utf8" });
  return { ok: run.status === 0, output: `${run.stdout}\n${run.stderr}` };
}

const ALPHA_FW = "frameworks/demo-alpha.yaml";
const ALPHA_MAP = "mappings/demo-alpha.yaml";

describe("validate.ts rules", () => {
  it("passes on the untouched fixture dataset", () => {
    const r = validateWith({});
    expect(r.output).toContain("Validation passed");
    expect(r.ok).toBe(true);
  }, 30_000);

  it("fails when a framework has requirements but no mappings file", () => {
    const r = validateWith({ "mappings/demo-beta.yaml": null });
    expect(r.ok).toBe(false);
    expect(r.output).toContain("framework demo-beta has no mappings file");
  }, 30_000);

  it("fails when an official mapping has no source_url", () => {
    const r = validateWith({ [ALPHA_MAP]: (t) => t.replace(/\n    source_url: https:\/\/example\.com\/alpha\/official-mapping/, "") });
    expect(r.ok).toBe(false);
    expect(r.output).toContain("an official mapping must cite where it is published");
  }, 30_000);

  it.each(["unverified", "secondary"])("fails when a mapping on a requirement marked %s has high confidence", (level) => {
    const r = validateWith({
      [ALPHA_FW]: (t) => t.replace(/(- id: demo-alpha:1\.1\n(?:    .*\n)*?    verification: )\w+/, `$1${level}`),
    });
    expect(r.ok).toBe(false);
    expect(r.output).toContain(`high confidence needs a requirement verified against the primary source (this one is ${level})`);
  }, 30_000);

  it("fails on a line break inside a text field", () => {
    const r = validateWith({
      [ALPHA_MAP]: (t) =>
        t.replace(
          "rationale: Both call for board-level accountability and regular reporting on AI risk.",
          'rationale: "Both call for board-level accountability\\nand regular reporting on AI risk."',
        ),
    });
    expect(r.ok).toBe(false);
    expect(r.output).toContain("contains a line break");
  }, 30_000);

  it("fails when a data file declares a different schema_version", () => {
    const r = validateWith({ [ALPHA_MAP]: (t) => t.replace('schema_version: "1.2.0"', 'schema_version: "1.0.0"') });
    expect(r.ok).toBe(false);
    expect(r.output).toContain("schema_version 1.0.0 differs");
  }, 30_000);

  it("fails when a requirement is listed twice under mappings", () => {
    const r = validateWith({
      [ALPHA_MAP]: (t) =>
        t.replace(
          "mappings:\n",
          "mappings:\n  - requirement_id: demo-alpha:1.2\n    control_id: CC-INV-01\n    relationship: related\n    rationale: A second copy of the same pair, which must be rejected.\n    confidence: low\n",
        ),
    });
    expect(r.ok).toBe(false);
    expect(r.output).toContain("duplicate mapping");
  }, 30_000);
});

describe("committed bundle", () => {
  it("dist/crosswalk.json is valid against schema/crosswalk.schema.json", () => {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const validate = ajv.compile(JSON.parse(readFileSync(join("schema", "crosswalk.schema.json"), "utf8")));
    const ok = validate(JSON.parse(readFileSync(join("dist", "crosswalk.json"), "utf8")));
    expect(validate.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
  });
});
