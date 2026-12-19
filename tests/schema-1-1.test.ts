// Schema 1.1.0 additions: mapping origin, requirement links, lifecycle stages, and risk taxonomies.
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import {
  REQUIREMENT_LINKS_COLUMNS,
  RISKS_COLUMNS,
  RISK_CONTROL_MAPPINGS_COLUMNS,
  buildCrosswalk,
  buildOutputFiles,
  type BuildInput,
} from "@/lib/build-crosswalk";
import {
  countByOrigin,
  countRisks,
  filterByOrigin,
  filterByStages,
  filterRisks,
  groupRisksByDimension,
  incomingLinks,
  linksForRequirement,
  matchesStages,
  outgoingLinks,
  parseOriginFilter,
  parseStages,
  resolveStages,
  risksForControl,
  toggleStage,
} from "@/lib/crosswalk";
import type { LifecycleStage } from "@/lib/types";
import { loadRaw } from "../scripts/load";
import { controls, domains } from "./fixtures";

const stages: LifecycleStage[] = [
  { id: "design", number: 1, name: "Design" },
  { id: "build", number: 2, name: "Build" },
  { id: "run", number: 3, name: "Run" },
];

const framework = (id: string) => ({
  id,
  name: `Framework ${id}`,
  short_name: id,
  publisher: "Example Authority",
  jurisdiction: "Nowhere",
  version: "1",
  status: "final" as const,
  nature: "standard" as const,
  source_url: `https://example.com/${id}`,
  retrieved_on: "2026-02-02",
  content_policy: "paraphrase" as const,
});

const input = (): BuildInput => ({
  controls: {
    schema_version: "1.1.0",
    domains,
    lifecycle_stages: stages,
    controls: controls.map((c, i) => (i === 0 ? c : { ...c, lifecycle_stages: i === 1 ? ["design"] : ["build", "run"] })),
  },
  frameworks: [
    {
      data: {
        schema_version: "1.1.0",
        framework: framework("one"),
        requirements: [
          { id: "one:1", ref: "1", title: "First", summary: "First requirement.", verification: "primary" },
          {
            id: "one:2",
            ref: "2",
            title: "Second",
            summary: "Second requirement.",
            verification: "primary",
            source_url: "https://example.com/one/2",
          },
        ],
      },
    },
    {
      data: {
        schema_version: "1.1.0",
        framework: framework("two"),
        requirements: [{ id: "two:A", ref: "A", title: "Alpha", summary: "Alpha requirement.", verification: "primary" }],
      },
    },
  ],
  mappings: [
    {
      data: {
        schema_version: "1.1.0",
        framework_id: "one",
        mappings: [
          {
            requirement_id: "one:1",
            control_id: "C-1",
            relationship: "equivalent",
            rationale: "Stated by the authors.",
            confidence: "high",
            mapping_origin: "official",
          },
          { requirement_id: "one:2", control_id: "C-2", relationship: "partial", rationale: "Our reading.", confidence: "medium" },
        ],
        requirement_links: [
          {
            requirement_id: "one:1",
            target_framework_id: "two",
            target_ref: "A",
            target_requirement_ids: ["two:A"],
            mapping_origin: "official",
            note: 'The source cites the draft numbering "Section 9".',
            source_locator: "Appendix Z",
          },
          {
            requirement_id: "one:2",
            target_framework_id: "two",
            target_ref: "Part B, general",
            target_scope: "section",
            relationship: "related",
            rationale: "Same topic.",
            confidence: "low",
            mapping_origin: "analyst",
            review_status: "disputed",
            source_url: "https://example.com/one/link",
          },
        ],
      },
    },
  ],
  riskTaxonomies: [
    {
      data: {
        schema_version: "1.1.0",
        taxonomy: {
          id: "tax",
          name: "Example taxonomy",
          framework_id: "one",
          version: "1",
          source_url: "https://example.com/one/risks",
          retrieved_on: "2026-02-03",
          discrepancies: [{ topic: "Count", detail: "Two documents give different counts." }],
        },
        dimensions: [
          { id: "d1", name: "Dimension one" },
          { id: "d2", name: "Dimension two" },
          { id: "d3", name: "Empty dimension" },
        ],
        risks: [
          {
            id: "R-1",
            dimension: "d1",
            title: "Risk one",
            summary: "First risk.",
            lifecycle_stages: ["design", "build"],
            abs_top_risk: true,
            abs_top_risk_note: "Tagged in one document only.",
            verification: "primary",
            mitigating_controls: [
              { control_id: "C-1", rationale: "Mitigates it.", confidence: "high", mapping_origin: "official", review_status: "agreed" },
              { control_id: "C-3", rationale: "Helps, with care.", confidence: "low" },
            ],
          },
          {
            id: "R-2",
            dimension: "d2",
            title: "Risk two",
            summary: "Second risk.",
            lifecycle_stages: ["run"],
            abs_top_risk: false,
            verification: "secondary",
            source_url: "https://example.com/one/risks/2",
            mitigating_controls: [{ control_id: "C-3", rationale: "Mitigates it.", confidence: "medium" }],
          },
          {
            id: "R-3",
            dimension: "d2",
            title: "Risk three",
            summary: "Third risk.",
            lifecycle_stages: [],
            abs_top_risk: true,
            verification: "unverified",
            mitigating_controls: [],
          },
        ],
      },
    },
  ],
});

describe("buildCrosswalk: schema 1.1.0", () => {
  const cw = buildCrosswalk(input());

  it("passes lifecycle stages and control tags through", () => {
    expect(cw.lifecycle_stages).toEqual(stages);
    expect(cw.controls[0].lifecycle_stages).toBeUndefined();
    expect(cw.controls[1].lifecycle_stages).toEqual(["design"]);
  });
  it("defaults every new collection to empty when the input has none", () => {
    const bare = input();
    delete bare.riskTaxonomies;
    delete bare.controls.lifecycle_stages;
    for (const m of bare.mappings) delete m.data.requirement_links;
    const out = buildCrosswalk(bare);
    expect(out.lifecycle_stages).toEqual([]);
    expect(out.requirement_links).toEqual([]);
    expect(out.risk_taxonomies).toEqual([]);
  });
  it("resolves mapping_origin on every mapping, defaulting to analyst", () => {
    expect(cw.mappings.map((m) => m.mapping_origin)).toEqual(["official", "analyst"]);
  });
  it("resolves requirement links with defaults and a source", () => {
    expect(cw.requirement_links).toEqual([
      {
        framework_id: "one",
        requirement_id: "one:1",
        target_framework_id: "two",
        target_ref: "A",
        target_scope: "requirement", // the default when the source file gives none
        target_requirement_ids: ["two:A"],
        mapping_origin: "official",
        note: 'The source cites the draft numbering "Section 9".',
        source_locator: "Appendix Z",
        review_status: "unreviewed",
        source_url: "https://example.com/one", // the framework's
      },
      {
        framework_id: "one",
        requirement_id: "one:2",
        target_framework_id: "two",
        target_ref: "Part B, general",
        target_scope: "section",
        target_requirement_ids: [],
        relationship: "related",
        rationale: "Same topic.",
        confidence: "low",
        mapping_origin: "analyst",
        review_status: "disputed",
        source_url: "https://example.com/one/link", // the link's own
      },
    ]);
  });
  it("falls back from the link source to the requirement source", () => {
    const raw = input();
    delete raw.mappings[0].data.requirement_links![1].source_url;
    expect(buildCrosswalk(raw).requirement_links[1].source_url).toBe("https://example.com/one/2");
  });
  it("flattens risk taxonomies and resolves defaults", () => {
    expect(cw.risk_taxonomies).toHaveLength(1);
    const t = cw.risk_taxonomies[0];
    expect(t).toMatchObject({ id: "tax", framework_id: "one", notes: [], retrieved_on: "2026-02-03" });
    expect(t.discrepancies).toHaveLength(1);
    expect(t.dimensions).toHaveLength(3);
    expect(t.risks.map((r) => r.source_url)).toEqual([
      "https://example.com/one/risks",
      "https://example.com/one/risks/2",
      "https://example.com/one/risks",
    ]);
    expect(t.risks[0].mitigating_controls).toEqual([
      { control_id: "C-1", rationale: "Mitigates it.", confidence: "high", mapping_origin: "official", review_status: "agreed" },
      { control_id: "C-3", rationale: "Helps, with care.", confidence: "low", mapping_origin: "analyst", review_status: "unreviewed" },
    ]);
  });
});

describe("buildOutputFiles: schema 1.1.0", () => {
  const cw = buildCrosswalk(input());
  const files = buildOutputFiles(cw);
  const lines = (name: string) => files[name].trimEnd().split("\n");

  it("writes the three new files alongside the original five", () => {
    expect(Object.keys(files).sort()).toEqual([
      "canonical_controls.csv",
      "crosswalk.json",
      "frameworks.csv",
      "mappings.csv",
      "requirement_links.csv",
      "requirements.csv",
      "risk_control_mappings.csv",
      "risks.csv",
    ]);
  });
  it("appends the new columns, so existing column positions do not move", () => {
    const mappingHeader = lines("mappings.csv")[0].split(",");
    expect(mappingHeader.at(-1)).toBe("mapping_origin");
    expect(mappingHeader.at(-2)).toBe("retrieved_on");
    expect(lines("mappings.csv")[1].endsWith(",official")).toBe(true);
    expect(lines("mappings.csv")[2].endsWith(",analyst")).toBe(true);
    const controlHeader = lines("canonical_controls.csv")[0].split(",");
    expect(controlHeader.at(-1)).toBe("lifecycle_stages");
    expect(controlHeader.at(-2)).toBe("evidence_examples");
    expect(lines("canonical_controls.csv")[1].endsWith(",")).toBe(true); // no tags
    expect(lines("canonical_controls.csv")[3].endsWith(",build | run")).toBe(true);
  });
  it("writes one row per requirement link", () => {
    const rows = lines("requirement_links.csv");
    expect(rows[0]).toBe(REQUIREMENT_LINKS_COLUMNS.join(","));
    expect(rows).toHaveLength(1 + cw.requirement_links.length);
    expect(rows[1]).toBe(
      'one,one:1,1,First,two,A,requirement,two:A,,,official,unreviewed,,"The source cites the draft numbering ""Section 9"".",Appendix Z,https://example.com/one,2026-02-02',
    );
  });
  it("writes one row per risk", () => {
    const rows = lines("risks.csv");
    expect(rows[0]).toBe(RISKS_COLUMNS.join(","));
    expect(rows).toHaveLength(1 + 3);
    expect(rows[1]).toBe(
      "tax,R-1,d1,Dimension one,Risk one,First risk.,design | build,true,Tagged in one document only.,primary,https://example.com/one/risks,2026-02-03",
    );
  });
  it("writes one row per risk and control pair", () => {
    const rows = lines("risk_control_mappings.csv");
    expect(rows[0]).toBe(RISK_CONTROL_MAPPINGS_COLUMNS.join(","));
    expect(rows).toHaveLength(1 + 3);
    expect(rows[1]).toBe("tax,R-1,Risk one,C-1,Board accountability,Mitigates it.,high,official,agreed");
    expect(rows[2]).toBe('tax,R-1,Risk one,C-3,Use-case inventory,"Helps, with care.",low,analyst,unreviewed');
  });
  it("uses snake_case column names", () => {
    for (const columns of [REQUIREMENT_LINKS_COLUMNS, RISKS_COLUMNS, RISK_CONTROL_MAPPINGS_COLUMNS]) {
      for (const c of columns) expect(c).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });
  it("writes header-only files when there is nothing to list", () => {
    const empty = buildOutputFiles(buildCrosswalk({ ...input(), riskTaxonomies: [] }));
    expect(empty["risks.csv"]).toBe(RISKS_COLUMNS.join(",") + "\n");
    expect(empty["risk_control_mappings.csv"]).toBe(RISK_CONTROL_MAPPINGS_COLUMNS.join(",") + "\n");
  });
});

describe("fixture dataset against the crosswalk schema", () => {
  it("is valid", () => {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const validate = ajv.compile(JSON.parse(readFileSync("schema/crosswalk.schema.json", "utf8")));
    const cw = buildCrosswalk(loadRaw("fixtures/data"));
    const ok = validate(JSON.parse(JSON.stringify(cw)));
    expect(validate.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
    expect(cw.mappings.every((m) => m.mapping_origin === "official" || m.mapping_origin === "analyst")).toBe(true);
  });
});

describe("mapping origin", () => {
  const items = [
    { id: 1, mapping_origin: "official" as const },
    { id: 2, mapping_origin: "analyst" as const },
    { id: 3, mapping_origin: "analyst" as const },
  ];
  it("parses the filter value, treating anything unknown as all", () => {
    expect(parseOriginFilter("official")).toBe("official");
    expect(parseOriginFilter("analyst")).toBe("analyst");
    expect(parseOriginFilter("")).toBe("all");
    expect(parseOriginFilter(null)).toBe("all");
    expect(parseOriginFilter("OFFICIAL")).toBe("all");
  });
  it("filters by origin", () => {
    expect(filterByOrigin(items, "official").map((i) => i.id)).toEqual([1]);
    expect(filterByOrigin(items, "analyst").map((i) => i.id)).toEqual([2, 3]);
    expect(filterByOrigin(items, "all")).toEqual(items);
    expect(filterByOrigin(items, "all")).not.toBe(items);
  });
  it("counts by origin", () => {
    expect(countByOrigin(items)).toEqual({ all: 3, official: 1, analyst: 2 });
    expect(countByOrigin([])).toEqual({ all: 0, official: 0, analyst: 0 });
  });
});

describe("requirement links", () => {
  const { requirement_links: links } = buildCrosswalk(input());
  it("separates outgoing from incoming links", () => {
    expect(outgoingLinks(links, "one")).toHaveLength(2);
    expect(outgoingLinks(links, "two")).toEqual([]);
    expect(incomingLinks(links, "two")).toHaveLength(2);
    expect(incomingLinks(links, "one")).toEqual([]);
  });
  it("finds the links of a requirement", () => {
    expect(linksForRequirement(links, "one:2").map((l) => l.target_ref)).toEqual(["Part B, general"]);
    expect(linksForRequirement(links, "two:A")).toEqual([]);
  });
});

describe("lifecycle stages", () => {
  it("parses the stage parameter, dropping unknown ids and keeping stage order", () => {
    expect(parseStages("run,design", stages)).toEqual(["design", "run"]);
    expect(parseStages(" build , nope ,build", stages)).toEqual(["build"]);
    expect(parseStages("", stages)).toEqual([]);
    expect(parseStages(null, stages)).toEqual([]);
    expect(parseStages("design", [])).toEqual([]);
  });
  it("toggles a stage in and out of the selection", () => {
    expect(toggleStage([], "run", stages)).toBe("run");
    expect(toggleStage(["run"], "design", stages)).toBe("design,run");
    expect(toggleStage(["design", "run"], "design", stages)).toBe("run");
    expect(toggleStage(["run"], "run", stages)).toBeNull();
  });
  it("matches everything when no stage is selected, including untagged items", () => {
    expect(matchesStages({}, [])).toBe(true);
    expect(matchesStages({ lifecycle_stages: [] }, [])).toBe(true);
    expect(matchesStages({ lifecycle_stages: ["run"] }, [])).toBe(true);
  });
  it("matches any selected stage, and hides untagged items when a filter is active", () => {
    expect(matchesStages({ lifecycle_stages: ["build", "run"] }, ["run"])).toBe(true);
    expect(matchesStages({ lifecycle_stages: ["build"] }, ["design", "build"])).toBe(true);
    expect(matchesStages({ lifecycle_stages: ["build"] }, ["run"])).toBe(false);
    expect(matchesStages({}, ["run"])).toBe(false);
    expect(matchesStages({ lifecycle_stages: [] }, ["run"])).toBe(false);
  });
  it("filters controls by stage", () => {
    const tagged = buildCrosswalk(input()).controls;
    expect(filterByStages(tagged, [])).toHaveLength(4);
    expect(filterByStages(tagged, ["design"]).map((c) => c.id)).toEqual(["C-2"]);
    expect(filterByStages(tagged, ["design", "run"]).map((c) => c.id)).toEqual(["C-2", "C-3", "C-4"]);
  });
  it("resolves stage ids to stages in stage order", () => {
    expect(resolveStages(["run", "design", "nope"], stages).map((s) => s.number)).toEqual([1, 3]);
    expect(resolveStages(undefined, stages)).toEqual([]);
  });
});

describe("risk taxonomies", () => {
  const taxonomies = buildCrosswalk(input()).risk_taxonomies;
  const risks = taxonomies[0].risks;

  it("filters by dimension, top risk, and stage, in combination", () => {
    expect(filterRisks(risks, {}).map((r) => r.id)).toEqual(["R-1", "R-2", "R-3"]);
    expect(filterRisks(risks, { dimension: "d2" }).map((r) => r.id)).toEqual(["R-2", "R-3"]);
    expect(filterRisks(risks, { topOnly: true }).map((r) => r.id)).toEqual(["R-1", "R-3"]);
    expect(filterRisks(risks, { stages: ["run"] }).map((r) => r.id)).toEqual(["R-2"]);
    expect(filterRisks(risks, { dimension: "d2", topOnly: true }).map((r) => r.id)).toEqual(["R-3"]);
    expect(filterRisks(risks, { dimension: "d2", topOnly: true, stages: ["run"] })).toEqual([]);
    expect(filterRisks(risks, { dimension: "", topOnly: false, stages: [] })).toHaveLength(3);
  });
  it("groups risks by dimension in dimension order, leaving out empty dimensions", () => {
    const groups = groupRisksByDimension(taxonomies[0].dimensions, risks);
    expect(groups.map((g) => [g.dimension.id, g.risks.map((r) => r.id)])).toEqual([
      ["d1", ["R-1"]],
      ["d2", ["R-2", "R-3"]],
    ]);
    expect(groupRisksByDimension(taxonomies[0].dimensions, [])).toEqual([]);
  });
  it("finds the risks a control mitigates", () => {
    const found = risksForControl(taxonomies, "C-3");
    expect(found.map((f) => [f.taxonomy.id, f.risk.id, f.link.confidence])).toEqual([
      ["tax", "R-1", "low"],
      ["tax", "R-2", "medium"],
    ]);
    expect(risksForControl(taxonomies, "C-4")).toEqual([]);
    expect(risksForControl([], "C-3")).toEqual([]);
  });
  it("counts risks across taxonomies", () => {
    expect(countRisks(taxonomies)).toBe(3);
    expect(countRisks([])).toBe(0);
  });
});
