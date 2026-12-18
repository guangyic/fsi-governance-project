/**
 * Applies the independent reviewer's verdicts.
 *
 *   tsx scripts/apply-review.ts
 *
 * Reads review/verdicts/<framework>.yaml, checks that every mapping has exactly one verdict,
 * sets review_status (agreed or disputed) on each mapping, link, and risk-control mapping in the
 * data files, and regenerates review/disputed.md.
 *
 * It never changes a relationship type, a confidence level, or a rationale. Disputes are recorded
 * for the maintainer to adjudicate; the "Decision" line of each entry in review/disputed.md is
 * preserved across runs.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import { parse, parseDocument, isMap, isSeq, type YAMLMap } from "yaml";
import { FRAMEWORK_ORDER } from "./load";

interface Verdict {
  requirement_id: string;
  control_id: string;
  verdict: "agreed" | "disputed";
  issue?: "relationship" | "confidence" | "both" | "remove";
  proposed_relationship?: string;
  proposed_confidence?: string;
  reason?: string;
}
interface RiskVerdict extends Omit<Verdict, "requirement_id"> {
  risk_id: string;
}
interface LinkVerdict {
  requirement_id: string;
  target_framework_id: string;
  target_ref: string;
  verdict: "agreed" | "disputed";
  reason?: string;
}
interface Contradiction {
  requirement_id: string;
  official: string;
  analyst: string;
  reason: string;
}
interface VerdictFile {
  framework_id: string;
  reviewed_on: string;
  verdicts?: Verdict[];
  link_verdicts?: LinkVerdict[];
  risk_taxonomy_id?: string;
  risk_verdicts?: RiskVerdict[];
  contradictions?: Contradiction[];
  missing?: { requirement_id: string; control_id: string; proposed_relationship: string; proposed_confidence?: string; reason: string }[];
  other_findings?: string[];
}

const VERDICT_DIR = join("review", "verdicts");
const OUT = join("review", "disputed.md");
const errors: string[] = [];

// Preserve decisions already recorded by the maintainer.
const decisions = new Map<string, string>();
if (existsSync(OUT)) {
  const text = readFileSync(OUT, "utf8");
  for (const m of text.matchAll(/^#### (D-[A-Za-z0-9-]+)[^\n]*\n[\s\S]*?^- \*\*Decision:\*\* (.*)$/gm)) decisions.set(m[1], m[2]);
}
const decision = (id: string) => decisions.get(id) ?? "_open_";

const files = existsSync(VERDICT_DIR) ? readdirSync(VERDICT_DIR).filter((f) => f.endsWith(".yaml")) : [];
const order = (id: string) => (FRAMEWORK_ORDER.indexOf(id) < 0 ? 99 : FRAMEWORK_ORDER.indexOf(id));
files.sort((a, b) => order(basename(a, ".yaml")) - order(basename(b, ".yaml")) || a.localeCompare(b));

const clean = (s: string | undefined) => (s ?? "").replace(/\u2014/g, ", ").replace(/\s+/g, " ").trim();
const sections: string[] = [];
const summary: string[] = [];
let totalDisputes = 0;
let totalReviewed = 0;

for (const file of files) {
  const fwId = basename(file, ".yaml");
  const vf = parse(readFileSync(join(VERDICT_DIR, file), "utf8"), { schema: "core" }) as VerdictFile;
  if (vf.framework_id !== fwId) errors.push(`${file}: framework_id does not match the file name`);

  const fwPath = join("data", "frameworks", `${fwId}.yaml`);
  const mapPath = join("data", "mappings", `${fwId}.yaml`);
  if (!existsSync(fwPath) || !existsSync(mapPath)) {
    errors.push(`${file}: no data files for ${fwId}`);
    continue;
  }
  const fw = parse(readFileSync(fwPath, "utf8"), { schema: "core" });
  const reqById = new Map<string, { ref: string; title: string }>(fw.requirements.map((r: { id: string }) => [r.id, r]));
  const reqLabel = (id: string) => {
    const r = reqById.get(id);
    return r ? `${r.ref}, ${r.title}` : id;
  };

  const doc = parseDocument(readFileSync(mapPath, "utf8"), { schema: "core" });
  const lines: string[] = [];
  let n = 0;
  let disputes = 0;
  let reviewed = 0;
  const nextId = () => `D-${fwId}-${String(++n).padStart(3, "0")}`;

  // ---- requirement to control mappings
  const verdictByPair = new Map<string, Verdict>();
  for (const v of vf.verdicts ?? []) {
    const key = `${v.requirement_id}|${v.control_id}`;
    if (verdictByPair.has(key)) errors.push(`${file}: duplicate verdict for ${key}`);
    verdictByPair.set(key, v);
  }
  const mappings = doc.get("mappings");
  const seen = new Set<string>();
  if (isSeq(mappings)) {
    for (const item of mappings.items) {
      if (!isMap(item)) continue;
      const m = item as YAMLMap;
      const key = `${m.get("requirement_id")}|${m.get("control_id")}`;
      seen.add(key);
      const v = verdictByPair.get(key);
      if (!v) {
        errors.push(`${file}: no verdict for mapping ${key}`);
        continue;
      }
      reviewed++;
      m.set("review_status", v.verdict);
      if (v.verdict !== "disputed") continue;
      if (!v.reason) errors.push(`${file}: disputed verdict for ${key} has no reason`);
      disputes++;
      const id = nextId();
      const proposed =
        v.issue === "remove"
          ? "remove the mapping"
          : [
              v.proposed_relationship ? `relationship \`${v.proposed_relationship}\`` : "",
              v.proposed_confidence ? `confidence \`${v.proposed_confidence}\`` : "",
            ]
              .filter(Boolean)
              .join(", ") || "see reason";
      lines.push(
        `#### ${id}: ${reqLabel(String(m.get("requirement_id")))} to ${m.get("control_id")}`,
        "",
        `- **Mapping:** \`${m.get("requirement_id")}\` to \`${m.get("control_id")}\` (${m.get("mapping_origin") ?? "analyst"})`,
        `- **Drafted:** relationship \`${m.get("relationship")}\`, confidence \`${m.get("confidence")}\``,
        `- **Reviewer proposes:** ${proposed}`,
        `- **Issue:** ${v.issue ?? "relationship"}`,
        `- **Reviewer's reason:** ${clean(v.reason)}`,
        `- **Drafter's rationale:** ${clean(String(m.get("rationale")))}`,
        `- **Decision:** ${decision(id)}`,
        "",
      );
    }
  }
  for (const key of verdictByPair.keys()) if (!seen.has(key)) errors.push(`${file}: verdict for unknown mapping ${key}`);

  // ---- requirement links
  const links = doc.get("requirement_links");
  const linkVerdicts = new Map((vf.link_verdicts ?? []).map((v) => [`${v.requirement_id}|${v.target_framework_id}|${v.target_ref}`, v]));
  if (isSeq(links) && vf.link_verdicts) {
    for (const item of links.items) {
      if (!isMap(item)) continue;
      const l = item as YAMLMap;
      const key = `${l.get("requirement_id")}|${l.get("target_framework_id")}|${l.get("target_ref")}`;
      const v = linkVerdicts.get(key);
      if (!v) {
        errors.push(`${file}: no link verdict for ${key}`);
        continue;
      }
      reviewed++;
      l.set("review_status", v.verdict);
      if (v.verdict !== "disputed") continue;
      disputes++;
      const id = nextId();
      lines.push(
        `#### ${id}: link ${reqLabel(String(l.get("requirement_id")))} to ${l.get("target_framework_id")} ${l.get("target_ref")}`,
        "",
        `- **Link:** \`${l.get("requirement_id")}\` to \`${l.get("target_framework_id")}\`, ${l.get("target_ref")} (${l.get("mapping_origin")})`,
        `- **Reviewer's reason:** ${clean(v.reason)}`,
        l.get("note") ? `- **Note on the link:** ${clean(String(l.get("note")))}` : "",
        `- **Decision:** ${decision(id)}`,
        "",
      );
    }
  }
  writeFileSync(mapPath, doc.toString({ lineWidth: 0 }));

  // ---- analyst mappings that contradict official ones
  for (const c of vf.contradictions ?? []) {
    disputes++;
    const id = nextId();
    lines.push(
      `#### ${id}: analyst mapping contradicts an official mapping, ${reqLabel(c.requirement_id)}`,
      "",
      `- **Requirement:** \`${c.requirement_id}\``,
      `- **Official mapping says:** ${clean(c.official)}`,
      `- **Analyst mappings imply:** ${clean(c.analyst)}`,
      `- **Reviewer's reason:** ${clean(c.reason)}`,
      `- **Decision:** ${decision(id)}`,
      "",
    );
  }

  // ---- risk to control mappings
  if (vf.risk_taxonomy_id && vf.risk_verdicts) {
    const taxPath = join("data", "risk-taxonomies", `${vf.risk_taxonomy_id}.yaml`);
    const tdoc = parseDocument(readFileSync(taxPath, "utf8"), { schema: "core" });
    const byPair = new Map(vf.risk_verdicts.map((v) => [`${v.risk_id}|${v.control_id}`, v]));
    const risks = tdoc.get("risks");
    if (isSeq(risks)) {
      for (const r of risks.items) {
        if (!isMap(r)) continue;
        const controls = (r as YAMLMap).get("mitigating_controls");
        if (!isSeq(controls)) continue;
        for (const item of controls.items) {
          if (!isMap(item)) continue;
          const m = item as YAMLMap;
          const riskId = String((r as YAMLMap).get("id"));
          const v = byPair.get(`${riskId}|${m.get("control_id")}`);
          if (!v) {
            errors.push(`${file}: no risk verdict for ${riskId}|${m.get("control_id")}`);
            continue;
          }
          reviewed++;
          m.set("review_status", v.verdict);
          if (v.verdict !== "disputed") continue;
          disputes++;
          const id = nextId();
          lines.push(
            `#### ${id}: risk ${riskId}, ${(r as YAMLMap).get("title")} to ${m.get("control_id")}`,
            "",
            `- **Risk mapping:** \`${riskId}\` mitigated by \`${m.get("control_id")}\``,
            `- **Drafted:** confidence \`${m.get("confidence")}\``,
            `- **Reviewer proposes:** ${v.issue === "remove" ? "remove the mapping" : v.proposed_confidence ? `confidence \`${v.proposed_confidence}\`` : "see reason"}`,
            `- **Reviewer's reason:** ${clean(v.reason)}`,
            `- **Drafter's rationale:** ${clean(String(m.get("rationale")))}`,
            `- **Decision:** ${decision(id)}`,
            "",
          );
        }
      }
    }
    writeFileSync(taxPath, tdoc.toString({ lineWidth: 0 }));
  }

  const section = [`### ${fw.framework.name} (\`${fwId}\`)`, "", `Reviewed on ${vf.reviewed_on}. ${reviewed} items reviewed, ${disputes} disputed.`, ""];
  section.push(...lines.filter((l, i, a) => !(l === "" && a[i - 1] === "")));
  if (vf.missing?.length) {
    section.push("#### Mappings the reviewer thinks are missing", "");
    for (const m of vf.missing)
      section.push(
        `- \`${m.requirement_id}\` (${reqLabel(m.requirement_id)}) to \`${m.control_id}\` as \`${m.proposed_relationship}\`${m.proposed_confidence ? `, confidence \`${m.proposed_confidence}\`` : ""}: ${clean(m.reason)}`,
      );
    section.push("");
  }
  if (vf.other_findings?.length) {
    section.push("#### Other findings from the reviewer", "");
    for (const f of vf.other_findings) section.push(`- ${clean(f)}`);
    section.push("");
  }
  sections.push(section.join("\n"));
  summary.push(`| \`${fwId}\` | ${reviewed} | ${disputes} | ${vf.missing?.length ?? 0} | ${vf.other_findings?.length ?? 0} |`);
  totalDisputes += disputes;
  totalReviewed += reviewed;
}

if (errors.length) {
  for (const e of errors) console.error(`error: ${e}`);
  console.error(`\napply-review failed: ${errors.length} error(s). Data files may be partly updated; fix the verdict files and run again.`);
  process.exit(1);
}

const md = `# Disputed mappings

This file lists every mapping where the independent reviewer disagreed with the drafter. It is generated by \`scripts/apply-review.ts\` from the verdict files in \`review/verdicts/\`.

Cross-cutting questions of method, gaps in the control library, and sources to recheck are in [open-questions.md](open-questions.md).

**Nothing here has been resolved.** The data files still hold the drafter's relationship type and confidence level, with \`review_status: disputed\`, and the explorer flags these mappings. Each dispute awaits a decision by the maintainer.

## How to adjudicate

1. Read the dispute, and check the source text where needed.
2. Replace \`_open_\` on the **Decision** line with the outcome and a short reason, for example \`keep as drafted: ...\`, \`accept reviewer: ...\`, or \`other: ...\`. Decision lines are preserved when this file is regenerated.
3. If the decision changes the mapping, edit the mapping in \`data/mappings/\` (or the risk taxonomy file) and set its \`review_status\` to \`agreed\`.

The drafter and the reviewer were separate AI agents. The reviewer did not draft any mapping, and neither saw the other's reasoning beyond the rationale stored in the data. Definitions of the relationship types and confidence levels are in \`docs/MAPPING_GUIDE.md\`.

## Summary

${totalDisputes} open disputes out of ${totalReviewed} items reviewed.

| Framework | Items reviewed | Disputed | Missing mappings proposed | Other findings |
|---|---|---|---|---|
${summary.join("\n")}

## Disputes by framework

${sections.join("\n")}`;
writeFileSync(OUT, md.replace(/\n{3,}/g, "\n\n").trimEnd() + "\n");
console.log(`Applied ${files.length} verdict file(s): ${totalReviewed} items reviewed, ${totalDisputes} disputed. Wrote ${OUT}.`);
