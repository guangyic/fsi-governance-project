// The two computed views of spec section 6: control agreement and the control-level gap summary.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildCoverageIndex,
  controlAgreement,
  coverageFor,
  gapAnalysis,
  gapControlSummary,
  parseControlSort,
  sortControlsByAgreement,
} from "@/lib/crosswalk";
import type { Crosswalk } from "@/lib/types";
import { controls, frameworks, mappings, requirements } from "./fixtures";

const index = buildCoverageIndex(mappings);
const ids = (items: { control_id: string }[]) => items.map((i) => i.control_id);

describe("controlAgreement", () => {
  // A: C-1 full, C-2 partial, C-3 related only, C-4 none. B: C-1 full, C-2 partial, C-3 full, C-4 full. C: nothing.
  it("counts frameworks that cover the control at Full or Partial level", () => {
    expect(controlAgreement(index, frameworks, "C-1")).toEqual({ covering: 2, total: 3 });
    expect(controlAgreement(index, frameworks, "C-2")).toEqual({ covering: 2, total: 3 });
    expect(controlAgreement(index, frameworks, "C-4")).toEqual({ covering: 1, total: 3 });
  });
  it("does not count related only, consistent with the coverage rule", () => {
    expect(coverageFor(index, "a", "C-3").level).toBe("related");
    expect(controlAgreement(index, frameworks, "C-3")).toEqual({ covering: 1, total: 3 });
  });
  it("uses only the frameworks passed in", () => {
    expect(controlAgreement(index, frameworks.slice(0, 1), "C-1")).toEqual({ covering: 1, total: 1 });
    expect(controlAgreement(index, [], "C-1")).toEqual({ covering: 0, total: 0 });
    expect(controlAgreement(index, frameworks, "C-unknown")).toEqual({ covering: 0, total: 3 });
  });
});

describe("sortControlsByAgreement", () => {
  it("keeps library order by default", () => {
    expect(sortControlsByAgreement(controls, index, frameworks, "library").map((c) => c.id)).toEqual(["C-1", "C-2", "C-3", "C-4"]);
  });
  it("puts the most agreed first, keeping library order on ties", () => {
    expect(sortControlsByAgreement(controls, index, frameworks, "most-agreed").map((c) => c.id)).toEqual(["C-1", "C-2", "C-3", "C-4"]);
  });
  it("puts the least covered first, keeping library order on ties", () => {
    expect(sortControlsByAgreement(controls, index, frameworks, "least-covered").map((c) => c.id)).toEqual(["C-3", "C-4", "C-1", "C-2"]);
  });
  it("does not change its input", () => {
    const input = [...controls];
    sortControlsByAgreement(input, index, frameworks, "least-covered");
    expect(input).toEqual(controls);
  });
  it("reads the sort parameter, defaulting to library order", () => {
    expect(parseControlSort("most-agreed")).toBe("most-agreed");
    expect(parseControlSort("least-covered")).toBe("least-covered");
    expect(parseControlSort("")).toBe("library");
    expect(parseControlSort("nonsense")).toBe("library");
    expect(parseControlSort(null)).toBe("library");
  });
});

describe("gapControlSummary on the fixture", () => {
  const data = { requirements, mappings };

  it("groups the controls the target calls for by baseline coverage", () => {
    // Target B calls for C-1 (broader, narrower), C-2 (partial), C-3 (equivalent), C-4 (partial, equivalent).
    const s = gapControlSummary(data, "a", "b", controls);
    expect(ids(s.not_covered)).toEqual(["C-3", "C-4"]); // A: related only and none
    expect(ids(s.covered_in_part)).toEqual(["C-1", "C-2"]); // C-1: full, but B:1 is broader; C-2: A is partial
    expect(ids(s.covered)).toEqual([]);
    const c1 = s.covered_in_part[0];
    expect(c1.target_relationships).toEqual(["broader", "narrower"]);
    expect(c1.requirement_ids).toEqual(["b:1", "b:6"]);
    expect(s.not_covered[1].requirement_ids).toEqual(["b:2", "b:3"]);
  });

  it("counts a control as covered only at full strength with equivalent or narrower target relationships", () => {
    const s = gapControlSummary(data, "b", "a", controls);
    expect(ids(s.covered)).toEqual(["C-1"]); // a:1 equivalent; the related mapping is ignored
    expect(ids(s.covered_in_part)).toEqual(["C-2"]); // B is partial on C-2
    expect(ids(s.not_covered)).toEqual([]); // a:3 is related only, so A calls for nothing more
  });

  it("calls for nothing when the target has no counted mappings", () => {
    expect(gapControlSummary(data, "a", "c")).toEqual({ not_covered: [], covered_in_part: [], covered: [] });
  });

  it("treats every called-for control as not covered when the baseline has no mappings", () => {
    const s = gapControlSummary(data, "c", "b", controls);
    expect(ids(s.not_covered)).toEqual(["C-1", "C-2", "C-3", "C-4"]);
  });

  it("orders by first appearance without a control order", () => {
    const s = gapControlSummary(data, "a", "b");
    expect(ids(s.not_covered)).toEqual(["C-3", "C-4"]);
  });

  it("does not change the requirement-level result", () => {
    const before = JSON.stringify(gapAnalysis(data, "a", "b"));
    gapControlSummary(data, "a", "b", controls);
    expect(JSON.stringify(gapAnalysis(data, "a", "b"))).toBe(before);
  });
});

describe("gapControlSummary on the real dataset: MAS AIRG to EU AI Act", () => {
  const cw = JSON.parse(readFileSync("dist/crosswalk.json", "utf8")) as Crosswalk;
  const data = { requirements: cw.requirements, mappings: cw.mappings };
  const baseline = "mas-airg";
  const target = "eu-ai-act";
  const summary = gapControlSummary(data, baseline, target, cw.controls);
  const { results } = gapAnalysis(data, baseline, target);

  it("finds both frameworks", () => {
    expect(cw.frameworks.some((f) => f.id === baseline)).toBe(true);
    expect(cw.frameworks.some((f) => f.id === target)).toBe(true);
  });

  it("lists every control the requirement-level analysis uses, once", () => {
    const fromResults = new Set(results.flatMap((r) => r.controls.map((c) => c.control_id)));
    const all = [...summary.not_covered, ...summary.covered_in_part, ...summary.covered].map((i) => i.control_id);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(all)).toEqual(fromResults);
    expect(all.length).toBeGreaterThan(0);
  });

  it("lists a not covered control in at least one requirement that is not covered", () => {
    for (const item of summary.not_covered) {
      const statuses = results.filter((r) => r.controls.some((c) => c.control_id === item.control_id)).map((r) => r.status);
      expect(statuses.length, item.control_id).toBeGreaterThan(0);
      expect(statuses.some((s) => s !== "covered"), item.control_id).toBe(true);
    }
  });

  it("agrees with the baseline coverage and the gap rule for every control", () => {
    const index = buildCoverageIndex(cw.mappings);
    for (const item of summary.not_covered) expect(coverageFor(index, baseline, item.control_id).strength).toBe(0);
    for (const item of summary.covered) {
      expect(coverageFor(index, baseline, item.control_id).strength).toBe(1);
      // Every requirement that calls for a fully covered control passes the gap rule on that control.
      for (const r of results.filter((r) => r.controls.some((c) => c.control_id === item.control_id))) {
        const c = r.controls.find((c) => c.control_id === item.control_id)!;
        expect(["equivalent", "narrower"]).toContain(c.target_relationship);
      }
    }
    for (const item of summary.covered_in_part) {
      const strength = coverageFor(index, baseline, item.control_id).strength;
      expect(strength === 0.5 || item.target_relationships.some((r) => r === "broader" || r === "partial")).toBe(true);
    }
  });

  it("follows the order of the control library", () => {
    const order = new Map(cw.controls.map((c, i) => [c.id, i]));
    for (const list of [summary.not_covered, summary.covered_in_part, summary.covered]) {
      const positions = list.map((i) => order.get(i.control_id)!);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
    }
  });
});
