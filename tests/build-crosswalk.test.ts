import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CONTROLS_COLUMNS,
  FRAMEWORKS_COLUMNS,
  MAPPINGS_COLUMNS,
  REQUIREMENTS_COLUMNS,
  buildCrosswalk,
  buildOutputFiles,
  toCsv,
  type BuildInput,
} from "@/lib/build-crosswalk";
import { loadRaw } from "../scripts/load";
import { controls, domains } from "./fixtures";

const input = (): BuildInput => ({
  controls: { schema_version: "9.9.9", domains, controls },
  frameworks: [
    {
      data: {
        schema_version: "9.9.9",
        framework: {
          id: "zeta",
          name: "Zeta Framework",
          short_name: "Zeta",
          publisher: "Example Authority",
          jurisdiction: "Nowhere",
          version: "2",
          status: "consultation",
          nature: "standard",
          source_url: "https://example.com/zeta",
          retrieved_on: "2026-03-01",
          content_policy: "paraphrase",
        },
        requirements: [
          { id: "zeta:1", ref: "1", title: "One", summary: "First, with a comma", verification: "primary" },
          {
            id: "zeta:2",
            ref: "2",
            title: "Two",
            summary: "Second",
            verification: "secondary",
            source_url: "https://example.com/zeta/2",
          },
        ],
      },
    },
    {
      data: {
        schema_version: "9.9.9",
        framework: {
          id: "alpha",
          name: "Alpha Framework",
          short_name: "Alpha",
          publisher: "Example Authority",
          jurisdiction: "Nowhere",
          version: "1",
          status: "final",
          nature: "regulation",
          source_url: "https://example.com/alpha",
          retrieved_on: "2026-05-20",
          content_policy: "ids-and-titles-only",
          fsi_lens: true,
        },
        requirements: [{ id: "alpha:1", ref: "1", title: "Only", summary: "Only one", verification: "unverified" }],
      },
    },
  ],
  mappings: [
    {
      data: {
        schema_version: "9.9.9",
        framework_id: "zeta",
        mappings: [
          { requirement_id: "zeta:1", control_id: "C-1", relationship: "equivalent", rationale: "Same thing.", confidence: "high" },
          {
            requirement_id: "zeta:2",
            control_id: "C-2",
            relationship: "partial",
            rationale: 'Overlaps, "in part".',
            confidence: "low",
            review_status: "disputed",
          },
          {
            requirement_id: "zeta:2",
            control_id: "C-3",
            relationship: "related",
            rationale: "Context.",
            confidence: "low",
            source_url: "https://example.com/zeta/own",
          },
        ],
        unmapped: [],
      },
    },
  ],
});

describe("buildCrosswalk", () => {
  it("sorts frameworks by the given order, then alphabetically", () => {
    expect(buildCrosswalk(input()).frameworks.map((f) => f.id)).toEqual(["alpha", "zeta"]);
    expect(buildCrosswalk(input(), ["zeta"]).frameworks.map((f) => f.id)).toEqual(["zeta", "alpha"]);
    expect(buildCrosswalk(input(), ["missing", "zeta", "alpha"]).frameworks.map((f) => f.id)).toEqual(["zeta", "alpha"]);
  });
  it("adds counts and defaults fsi_lens to false", () => {
    const { frameworks } = buildCrosswalk(input());
    expect(frameworks.find((f) => f.id === "zeta")).toMatchObject({ fsi_lens: false, requirement_count: 2, mapping_count: 3 });
    expect(frameworks.find((f) => f.id === "alpha")).toMatchObject({ fsi_lens: true, requirement_count: 1, mapping_count: 0 });
  });
  it("uses the latest retrieval date as data_as_of, and the control library's schema version", () => {
    const cw = buildCrosswalk(input());
    expect(cw.data_as_of).toBe("2026-05-20");
    expect(cw.schema_version).toBe("9.9.9");
    expect(buildCrosswalk({ ...input(), frameworks: [], mappings: [] }).data_as_of).toBe("");
  });
  it("falls back from requirement source to framework source", () => {
    const { requirements } = buildCrosswalk(input());
    expect(requirements.find((r) => r.id === "zeta:1")).toMatchObject({ framework_id: "zeta", source_url: "https://example.com/zeta" });
    expect(requirements.find((r) => r.id === "zeta:2")?.source_url).toBe("https://example.com/zeta/2");
  });
  it("resolves every mapping to a source and a review status", () => {
    const { mappings } = buildCrosswalk(input());
    expect(mappings.map((m) => [m.control_id, m.review_status, m.source_url])).toEqual([
      ["C-1", "unreviewed", "https://example.com/zeta"],
      ["C-2", "disputed", "https://example.com/zeta/2"],
      ["C-3", "unreviewed", "https://example.com/zeta/own"],
    ]);
    expect(mappings.every((m) => m.framework_id === "zeta")).toBe(true);
  });
  it("ignores mapping files for frameworks that do not exist", () => {
    const raw = input();
    raw.mappings[0].data.framework_id = "ghost";
    expect(buildCrosswalk(raw).mappings).toEqual([]);
  });
});

describe("toCsv", () => {
  it("writes a header row and a trailing newline", () => {
    expect(toCsv([{ a: 1, b: "x" }], ["a", "b"])).toBe("a,b\n1,x\n");
    expect(toCsv([], ["a", "b"])).toBe("a,b\n");
  });
  it("quotes commas, quotes, and line breaks, and leaves undefined empty", () => {
    expect(toCsv([{ a: "x, y", b: 'say "hi"', c: "l1\nl2", d: undefined, e: false }], ["a", "b", "c", "d", "e"])).toBe(
      'a,b,c,d,e\n"x, y","say ""hi""","l1\nl2",,false\n',
    );
  });
  it("writes only the listed columns, in order", () => {
    expect(toCsv([{ a: 1, b: 2, c: 3 }], ["c", "a"])).toBe("c,a\n3,1\n");
  });
});

describe("buildOutputFiles", () => {
  const cw = buildCrosswalk(input());
  const files = buildOutputFiles(cw);
  const lines = (name: string) => files[name].trimEnd().split("\n");

  it("writes the original five output files", () => {
    for (const name of ["canonical_controls.csv", "crosswalk.json", "frameworks.csv", "mappings.csv", "requirements.csv"]) {
      expect(Object.keys(files)).toContain(name);
    }
    expect(JSON.parse(files["crosswalk.json"])).toEqual(JSON.parse(JSON.stringify(cw)));
  });
  it("writes one row per mapping with snake_case columns", () => {
    const rows = lines("mappings.csv");
    expect(rows[0]).toBe(MAPPINGS_COLUMNS.join(","));
    expect(rows).toHaveLength(1 + cw.mappings.length);
    expect(rows[1]).toBe(
      "zeta,Zeta Framework,2,consultation,zeta:1,1,One,C-1,Board accountability,Governance,equivalent,high,unreviewed,Same thing.,primary,https://example.com/zeta,2026-03-01,analyst",
    );
    expect(rows[2]).toContain('"Overlaps, ""in part""."');
    for (const columns of [MAPPINGS_COLUMNS, CONTROLS_COLUMNS, FRAMEWORKS_COLUMNS, REQUIREMENTS_COLUMNS]) {
      for (const c of columns) expect(c).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });
  it("writes one row per control, framework, and requirement", () => {
    expect(lines("canonical_controls.csv")).toHaveLength(1 + cw.controls.length);
    expect(lines("canonical_controls.csv")[1]).toBe(
      "C-1,gov,Governance,Board accountability,The board is accountable for AI risk.,false,true,true,Synthetic evidence,",
    );
    expect(lines("frameworks.csv")).toHaveLength(1 + cw.frameworks.length);
    expect(lines("frameworks.csv")[0]).toBe(FRAMEWORKS_COLUMNS.join(","));
    expect(lines("requirements.csv")).toHaveLength(1 + cw.requirements.length);
    expect(lines("requirements.csv")[2]).toBe('zeta:1,zeta,1,,One,"First, with a comma",primary,https://example.com/zeta');
  });
});

describe("fixture dataset", () => {
  // The fixture frameworks live in fixtures/data; the loader takes the control library from data/.
  const cw = buildCrosswalk(loadRaw("fixtures/data"));

  it("builds a consistent bundle", () => {
    const controlIds = new Set(cw.controls.map((c) => c.id));
    const requirementIds = new Set(cw.requirements.map((r) => r.id));
    const frameworkIds = new Set(cw.frameworks.map((f) => f.id));
    expect(cw.frameworks.length).toBeGreaterThan(1);
    for (const m of cw.mappings) {
      expect(controlIds.has(m.control_id)).toBe(true);
      expect(requirementIds.has(m.requirement_id)).toBe(true);
      expect(frameworkIds.has(m.framework_id)).toBe(true);
      expect(m.source_url).toMatch(/^https:\/\//);
      expect(m.rationale.length).toBeGreaterThan(0);
    }
    expect(cw.frameworks.some((f) => f.fsi_lens)).toBe(true);
    expect(cw.unmapped.every((u) => requirementIds.has(u.requirement_id))).toBe(true);
  });
  it("writes only keys that the crosswalk schema knows", () => {
    const schema = JSON.parse(readFileSync("schema/crosswalk.schema.json", "utf8")) as {
      properties: Record<string, unknown>;
    };
    for (const key of Object.keys(cw)) expect(Object.keys(schema.properties)).toContain(key);
    for (const key of ["schema_version", "data_as_of", "domains", "controls", "frameworks", "requirements", "mappings", "unmapped"]) {
      expect(cw).toHaveProperty(key);
    }
  });
});
