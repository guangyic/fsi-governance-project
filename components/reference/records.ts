// Build-time readers for the project's own records, so that the reference pages quote figures
// computed from the files rather than copied by hand. Server only: these read from the repository.
//
// - review/decisions.yaml and review/verdicts/*.yaml: the review and the adjudication.
// - schema/CHANGELOG.md: the list of schema versions and their dates.
//
// Each reader returns null if its files are missing or unreadable, and the pages then leave the
// figures out rather than fail the build.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

type Obj = Record<string, unknown>;
const list = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);

export interface FrameworkReview {
  framework_id: string;
  reviewed: number;
  disputed: number;
  contradictions: number;
  decided: number;
  missing_proposed: number;
}

export interface ReviewRecord {
  decided_on: string;
  /** Items the reviewers looked at: mappings, links, and risk to control mappings. */
  reviewed: number;
  disputed: number;
  contradictions: number;
  /** Entries in the dispute log: the disputed items plus the contradictions. */
  entries: number;
  decided: number;
  mapping_disputes: number;
  outcomes: {
    accept_reviewer: number;
    keep_as_drafted: number;
    /** Decided differently from both the drafter and the reviewer. */
    other: number;
    /** Contradictions between analyst and official mappings, each decided on its own. */
    contradictions: number;
  };
  removed: number;
  rationales_rewritten: number;
  added: number;
  /** Agreed mappings that were changed to follow a ruling. */
  retyped_for_consistency: number;
  by_framework: FrameworkReview[];
}

function kindOf(id: string): string | undefined {
  return /-([MLCR])-/.exec(id)?.[1];
}

export function readReviewRecord(root = process.cwd()): ReviewRecord | null {
  try {
    const decisionsFile = join(root, "review", "decisions.yaml");
    const verdictDir = join(root, "review", "verdicts");
    if (!existsSync(decisionsFile) || !existsSync(verdictDir)) return null;
    const record = parse(readFileSync(decisionsFile, "utf8")) as Obj;
    const decisions = list(record.decisions);

    const by_framework: FrameworkReview[] = [];
    for (const file of readdirSync(verdictDir).filter((f) => f.endsWith(".yaml")).sort()) {
      const v = parse(readFileSync(join(verdictDir, file), "utf8")) as Obj;
      const id = String(v.framework_id ?? file.replace(/\.yaml$/, ""));
      const items = [...list(v.verdicts), ...list(v.link_verdicts), ...list(v.risk_verdicts)];
      by_framework.push({
        framework_id: id,
        reviewed: items.length,
        disputed: items.filter((x) => x.verdict === "disputed").length,
        contradictions: list(v.contradictions).length,
        decided: decisions.filter((d) => String(d.id).startsWith(`D-${id}-`)).length,
        missing_proposed: list(v.missing).length,
      });
    }

    const sum = (k: keyof FrameworkReview) => by_framework.reduce((n, f) => n + (f[k] as number), 0);
    const notContradiction = decisions.filter((d) => kindOf(String(d.id)) !== "C");
    return {
      decided_on: String(record.decided_on ?? ""),
      reviewed: sum("reviewed"),
      disputed: sum("disputed"),
      contradictions: sum("contradictions"),
      entries: sum("disputed") + sum("contradictions"),
      decided: decisions.length,
      mapping_disputes: decisions.filter((d) => kindOf(String(d.id)) === "M").length,
      outcomes: {
        accept_reviewer: notContradiction.filter((d) => d.outcome === "accept_reviewer").length,
        keep_as_drafted: notContradiction.filter((d) => d.outcome === "keep_as_drafted").length,
        other: notContradiction.filter((d) => d.outcome === "other").length,
        contradictions: decisions.filter((d) => kindOf(String(d.id)) === "C").length,
      },
      removed: decisions.filter((d) => (d.result as Obj | undefined)?.remove === true).length,
      rationales_rewritten: decisions.filter((d) => typeof d.rationale === "string" && d.rationale.length > 0).length,
      added: list(record.additions).length,
      retyped_for_consistency: list(record.consequential).length,
      by_framework,
    };
  } catch {
    return null;
  }
}

export interface SchemaVersion {
  version: string;
  date: string;
}

/** The versions listed in schema/CHANGELOG.md, oldest first, from headings such as "## 1.2.0 (2026-12-19)". */
export function readSchemaVersions(root = process.cwd()): SchemaVersion[] | null {
  try {
    const text = readFileSync(join(root, "schema", "CHANGELOG.md"), "utf8");
    const out: SchemaVersion[] = [];
    for (const m of text.matchAll(/^##\s+(\d+\.\d+\.\d+)\s*\((\d{4}-\d{2}-\d{2})\)/gm)) out.push({ version: m[1], date: m[2] });
    return out.length > 0 ? out : null;
  } catch {
    return null;
  }
}

/** Size of a published file, for example "576 KB", or null if it cannot be read. */
export function fileSize(name: string, root = process.cwd()): string | null {
  try {
    const bytes = statSync(join(root, "dist", name)).size;
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  } catch {
    return null;
  }
}
