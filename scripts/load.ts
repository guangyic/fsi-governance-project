import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import { parse } from "yaml";
import type { ControlsFile, FrameworkFile, MappingsFile, RiskTaxonomyFile } from "../lib/types";

export interface RawData {
  controls: ControlsFile;
  frameworks: { file: string; data: FrameworkFile }[];
  mappings: { file: string; data: MappingsFile }[];
  riskTaxonomies: { file: string; data: RiskTaxonomyFile }[];
}

export function argValue(flag: string, fallback: string): string {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function readYaml<T>(path: string): T {
  // YAML dates such as 2026-12-18 are kept as strings by the core schema.
  return parse(readFileSync(path, "utf8"), { schema: "core" }) as T;
}

function listYaml(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".yaml"))
    .sort()
    .map((f) => join(dir, f));
}

export function loadRaw(dataDir: string): RawData {
  return {
    // Fixture directories reuse the real control library.
    controls: readYaml<ControlsFile>(
      existsSync(join(dataDir, "canonical-controls.yaml"))
        ? join(dataDir, "canonical-controls.yaml")
        : join("data", "canonical-controls.yaml"),
    ),
    frameworks: listYaml(join(dataDir, "frameworks")).map((file) => ({ file, data: readYaml<FrameworkFile>(file) })),
    mappings: listYaml(join(dataDir, "mappings")).map((file) => ({ file, data: readYaml<MappingsFile>(file) })),
    riskTaxonomies: listYaml(join(dataDir, "risk-taxonomies")).map((file) => ({
      file,
      data: readYaml<RiskTaxonomyFile>(file),
    })),
  };
}

export const stem = (file: string) => basename(file, ".yaml");

// Display order for frameworks. Unknown ids sort after these, alphabetically.
export const FRAMEWORK_ORDER = [
  "mas-mindforge",
  "mas-feat",
  "mas-veritas",
  "mas-airg",
  "imda-mgf-2e",
  "imda-mgf-genai",
  "imda-mgf-agentic",
  "ai-verify",
  "nist-ai-rmf",
  "nist-ai-600-1",
  "iso-42001",
  "eu-ai-act",
  "owasp-llm-top10",
  "hkma-ai",
];
