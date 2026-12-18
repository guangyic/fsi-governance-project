/**
 * Builds the generated bundle from the YAML sources.
 *
 *   tsx scripts/build-data.ts [--data-dir data] [--out-dir dist]
 *
 * Writes crosswalk.json plus BigQuery-friendly CSVs (snake_case columns, one row per record;
 * mappings.csv has one row per mapping). When writing to dist, also copies the files to
 * public/data so the static site can serve them as downloads.
 *
 * The bundle and CSV logic lives in lib/build-crosswalk.ts so that it can be unit tested.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argValue, loadRaw, FRAMEWORK_ORDER } from "./load";
import { buildCrosswalk, buildOutputFiles } from "../lib/build-crosswalk";

const dataDir = argValue("--data-dir", "data");
const outDir = argValue("--out-dir", "dist");

const crosswalk = buildCrosswalk(loadRaw(dataDir), FRAMEWORK_ORDER);
const files = buildOutputFiles(crosswalk);

const targets = outDir === "dist" ? [outDir, join("public", "data")] : [outDir];
for (const dir of targets) {
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
}
console.log(
  `Built ${Object.keys(files).length} files in ${targets.join(" and ")}: ${crosswalk.frameworks.length} frameworks, ${crosswalk.requirements.length} requirements, ${crosswalk.mappings.length} mappings.`,
);
