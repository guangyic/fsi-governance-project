import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  NO_COVERAGE,
  UNGROUPED_SECTION,
  anchorId,
  applyLens,
  buildCoverageIndex,
  buildSearchIndex,
  controlsInDomain,
  coverageCell,
  coverageFor,
  domainCoverage,
  formatDate,
  frameworkCoverage,
  fsiLensFrameworks,
  gapAnalysis,
  getControl,
  getFramework,
  groupControlsByDomain,
  groupMappingsByFramework,
  groupRequirementsBySection,
  loosenText,
  mappingsForControl,
  mappingsForFramework,
  mappingsForRequirement,
  matchesClose,
  matchesExact,
  matchesQuery,
  plural,
  relationshipStrength,
  requirementsForFramework,
  searchControls,
  searchItems,
  searchRequirements,
} from "@/lib/crosswalk";
import type { Crosswalk } from "@/lib/types";
import { controls, domains, frameworks, mappings, requirements } from "./fixtures";

describe("relationshipStrength", () => {
  it("counts equivalent and broader as full", () => {
    expect(relationshipStrength("equivalent")).toBe(1);
    expect(relationshipStrength("broader")).toBe(1);
  });
  it("counts partial and narrower as half", () => {
    expect(relationshipStrength("partial")).toBe(0.5);
    expect(relationshipStrength("narrower")).toBe(0.5);
  });
  it("counts related as nothing", () => {
    expect(relationshipStrength("related")).toBe(0);
  });
});

describe("coverageCell", () => {
  it("returns no coverage for no mappings", () => {
    expect(coverageCell([])).toEqual(NO_COVERAGE);
    expect(NO_COVERAGE).toEqual({ level: "none", strength: 0, mapping_count: 0 });
  });
  it("takes the strongest mapping, in any order", () => {
    expect(coverageCell([{ relationship: "related" }, { relationship: "broader" }, { relationship: "partial" }])).toEqual({
      level: "full",
      strength: 1,
      mapping_count: 3,
    });
    expect(coverageCell([{ relationship: "narrower" }, { relationship: "related" }])).toMatchObject({
      level: "partial",
      strength: 0.5,
    });
  });
  it("keeps related only distinct from no mapping, although both have strength 0", () => {
    const cell = coverageCell([{ relationship: "related" }]);
    expect(cell).toEqual({ level: "related", strength: 0, mapping_count: 1 });
    expect(cell.level).not.toBe(NO_COVERAGE.level);
  });
});

describe("coverage index", () => {
  const index = buildCoverageIndex(mappings);

  it("gives the coverage of a control by a framework", () => {
    expect(coverageFor(index, "a", "C-1")).toEqual({ level: "full", strength: 1, mapping_count: 2 });
    expect(coverageFor(index, "a", "C-2").level).toBe("partial");
    expect(coverageFor(index, "a", "C-3").level).toBe("related");
    expect(coverageFor(index, "a", "C-4")).toEqual(NO_COVERAGE);
  });
  it("combines mappings from different requirements of one framework", () => {
    // b:1 broader, b:5 related, and b:6 narrower all point at C-1.
    expect(coverageFor(index, "b", "C-1")).toEqual({ level: "full", strength: 1, mapping_count: 3 });
  });
  it("returns no coverage for unknown frameworks and controls", () => {
    expect(coverageFor(index, "zzz", "C-1")).toEqual(NO_COVERAGE);
    expect(coverageFor(index, "a", "C-99")).toEqual(NO_COVERAGE);
  });
});

describe("frameworkCoverage", () => {
  const index = buildCoverageIndex(mappings);

  it("computes the share of controls with strength above 0, and the weighted figure", () => {
    // A: C-1 full, C-2 partial, C-3 related only, C-4 none.
    expect(frameworkCoverage(index, "a", controls)).toEqual({
      total: 4,
      covered: 2,
      full: 1,
      partial: 1,
      related_only: 1,
      percent: 50,
      weighted_percent: 38, // (1 + 0.5) / 4 = 37.5, rounded
    });
  });
  it("handles full coverage", () => {
    // B: C-1 full, C-2 partial, C-3 full, C-4 full.
    expect(frameworkCoverage(index, "b", controls)).toMatchObject({ covered: 4, percent: 100, weighted_percent: 88 });
  });
  it("returns zero for a framework with no mappings and for an empty control set", () => {
    expect(frameworkCoverage(index, "c", controls)).toMatchObject({ covered: 0, percent: 0, weighted_percent: 0 });
    expect(frameworkCoverage(index, "a", [])).toMatchObject({ total: 0, percent: 0, weighted_percent: 0 });
  });
  it("computes the same figures per domain", () => {
    expect(domainCoverage(index, "a", controls, "gov")).toMatchObject({ total: 2, covered: 2, percent: 100, weighted_percent: 75 });
    expect(domainCoverage(index, "a", controls, "ops")).toMatchObject({ total: 2, covered: 0, related_only: 1, percent: 0 });
    expect(domainCoverage(index, "a", controls, "empty")).toMatchObject({ total: 0, percent: 0 });
  });
});

describe("gapAnalysis", () => {
  const data = { requirements, mappings };
  const status = (baseline: string, target: string) =>
    Object.fromEntries(gapAnalysis(data, baseline, target).results.map((r) => [r.requirement.id, r.status]));

  it("classifies each target requirement against the baseline", () => {
    // Baseline A: C-1 full, C-2 partial, C-3 related only (strength 0), C-4 none.
    expect(status("a", "b")).toEqual({
      "b:1": "partly-covered", // C-1 full, C-2 partial: not full on all
      "b:2": "gap", // C-3 related only and C-4 none: no strength on any
      "b:3": "gap", // C-4 none
      "b:4": "not-assessed", // unmapped
      "b:5": "not-assessed", // related only
      "b:6": "covered", // C-1 full
    });
  });
  it("returns summary counts that add up", () => {
    const { summary, results } = gapAnalysis(data, "a", "b");
    expect(summary).toEqual({ covered: 1, "partly-covered": 1, gap: 2, "not-assessed": 2, total: 6 });
    expect(results).toHaveLength(6);
    expect(summary.covered + summary["partly-covered"] + summary.gap + summary["not-assessed"]).toBe(summary.total);
  });
  it("lists the controls involved, leaving out related mappings", () => {
    const { results } = gapAnalysis(data, "a", "b");
    const b1 = results.find((r) => r.requirement.id === "b:1")!;
    expect(b1.controls).toEqual([
      { control_id: "C-1", target_relationship: "broader", baseline: { level: "full", strength: 1, mapping_count: 2 } },
      { control_id: "C-2", target_relationship: "partial", baseline: { level: "partial", strength: 0.5, mapping_count: 1 } },
    ]);
    const b2 = results.find((r) => r.requirement.id === "b:2")!;
    expect(b2.controls.map((c) => c.baseline.level)).toEqual(["related", "none"]);
    expect(results.find((r) => r.requirement.id === "b:5")!.controls).toEqual([]);
  });
  it("is partly covered when only some controls have baseline strength", () => {
    // Target A requirement a:1 maps to C-1 (equivalent; the related mapping is ignored).
    // Baseline B has full strength on C-1 and partial on C-2.
    expect(status("b", "a")).toEqual({
      "a:1": "covered",
      "a:2": "partly-covered", // B is only partial on C-2
      "a:3": "not-assessed", // related only
    });
  });
  it("never calls a requirement covered when it asks for more than the control", () => {
    // The baseline is equivalent to C-9, so it has full strength on it.
    const reqs = ["equivalent", "narrower", "broader", "partial"].map((rel) => ({ id: `t:${rel}`, framework_id: "t" }));
    const maps = [
      { framework_id: "base", requirement_id: "base:1", control_id: "C-9", relationship: "equivalent" as const },
      ...reqs.map((r) => ({ framework_id: "t", requirement_id: r.id, control_id: "C-9", relationship: r.id.slice(2) as "equivalent" })),
    ];
    const result = gapAnalysis({ requirements: reqs, mappings: maps }, "base", "t");
    expect(Object.fromEntries(result.results.map((r) => [r.requirement.id, r.status]))).toEqual({
      "t:equivalent": "covered",
      "t:narrower": "covered", // meeting the control meets the requirement
      "t:broader": "partly-covered", // the requirement adds elements the control lacks
      "t:partial": "partly-covered",
    });
  });
  it("treats every mapped requirement as a gap when the baseline has no mappings", () => {
    const { summary } = gapAnalysis(data, "c", "b");
    expect(summary).toMatchObject({ covered: 0, "partly-covered": 0, gap: 4, "not-assessed": 2 });
  });
  it("returns nothing for a target with no requirements", () => {
    expect(gapAnalysis(data, "a", "c")).toEqual({
      results: [],
      summary: { covered: 0, "partly-covered": 0, gap: 0, "not-assessed": 0, total: 0 },
    });
  });
  it("keeps the requirements in their original order", () => {
    expect(gapAnalysis(data, "a", "b").results.map((r) => r.requirement.ref)).toEqual(["1", "2", "3", "4", "5", "6"]);
  });
});

describe("lookups", () => {
  it("finds frameworks and controls by id", () => {
    expect(getFramework(frameworks, "b")?.short_name).toBe("B");
    expect(getFramework(frameworks, "nope")).toBeUndefined();
    expect(getControl(controls, "C-3")?.title).toBe("Use-case inventory");
    expect(getControl(controls, "nope")).toBeUndefined();
  });
  it("filters requirements and mappings by framework", () => {
    expect(requirementsForFramework(requirements, "a")).toHaveLength(3);
    expect(requirementsForFramework(requirements, "c")).toEqual([]);
    expect(mappingsForFramework(mappings, "b")).toHaveLength(7);
  });
  it("filters mappings by control and by requirement", () => {
    expect(mappingsForControl(mappings, "C-1").map((m) => m.requirement_id)).toEqual(["a:1", "a:1", "b:1", "b:5", "b:6"]);
    expect(mappingsForRequirement(mappings, "b:2").map((m) => m.control_id)).toEqual(["C-3", "C-4"]);
    expect(mappingsForRequirement(mappings, "b:4")).toEqual([]);
  });
  it("filters and groups controls by domain", () => {
    expect(controlsInDomain(controls, "ops").map((c) => c.id)).toEqual(["C-3", "C-4"]);
    const groups = groupControlsByDomain(domains, controls);
    expect(groups.map((g) => g.domain.id)).toEqual(["gov", "ops"]); // the empty domain is left out
    expect(groups[0].controls.map((c) => c.id)).toEqual(["C-1", "C-2"]);
  });
  it("groups mappings by framework in framework order, leaving out frameworks with none", () => {
    const groups = groupMappingsByFramework(frameworks, mappingsForControl(mappings, "C-4"));
    expect(groups.map((g) => g.framework.id)).toEqual(["b"]);
    expect(groups[0].mappings).toHaveLength(2);
    expect(groupMappingsByFramework(frameworks, mappings).map((g) => g.framework.id)).toEqual(["a", "b"]);
  });
});

describe("FSI lens", () => {
  it("is driven by the fsi_lens flag", () => {
    expect(fsiLensFrameworks(frameworks).map((f) => f.id)).toEqual(["a", "c"]);
  });
  it("filters only when the lens is on, and does not mutate the input", () => {
    expect(applyLens(frameworks, true).map((f) => f.id)).toEqual(["a", "c"]);
    const all = applyLens(frameworks, false);
    expect(all).toEqual(frameworks);
    expect(all).not.toBe(frameworks);
  });
});

describe("groupRequirementsBySection", () => {
  it("groups by section in first-seen order and keeps requirement order", () => {
    const groups = groupRequirementsBySection(requirementsForFramework(requirements, "b"));
    expect(groups.map((g) => g.section)).toEqual(["Alpha", "Beta", UNGROUPED_SECTION]);
    expect(groups[0].requirements.map((r) => r.ref)).toEqual(["1", "4", "6"]);
    expect(groups[1].requirements.map((r) => r.ref)).toEqual(["2", "5"]);
  });
  it("puts requirements with a missing or blank section under the general heading", () => {
    const groups = groupRequirementsBySection([{ section: undefined }, { section: "  " }, { section: "X" }]);
    expect(groups.map((g) => [g.section, g.requirements.length])).toEqual([
      [UNGROUPED_SECTION, 2],
      ["X", 1],
    ]);
  });
  it("returns nothing for no requirements", () => {
    expect(groupRequirementsBySection([])).toEqual([]);
  });
});

describe("text search", () => {
  it("matches every term, ignoring case and accents", () => {
    expect(matchesQuery("board RISK", ["The Board oversees AI risk"])).toBe(true);
    expect(matchesQuery("board cyber", ["The Board oversees AI risk"])).toBe(false);
    expect(matchesQuery("resume", ["Résumé screening"])).toBe(true);
  });
  it("matches terms across fields and skips undefined fields", () => {
    expect(matchesQuery("1.2 inventory", ["1.2", undefined, "Inventory of use cases"])).toBe(true);
  });
  it("matches everything for an empty or blank query", () => {
    expect(matchesQuery("", ["anything"])).toBe(true);
    expect(matchesQuery("   ", [])).toBe(true);
  });
  it("searches controls by id, title, and summary", () => {
    expect(searchControls(controls, "c-3").map((c) => c.id)).toEqual(["C-3"]);
    expect(searchControls(controls, "policy").map((c) => c.id)).toEqual(["C-2"]);
    expect(searchControls(controls, "incidents end").map((c) => c.id)).toEqual(["C-4"]);
    expect(searchControls(controls, "")).toHaveLength(controls.length);
    expect(searchControls(controls, "no such thing")).toEqual([]);
  });
  it("searches requirements by ref, title, summary, and section", () => {
    expect(searchRequirements(requirements, "inventory").map((r) => r.id)).toEqual(["a:3", "b:2"]);
    expect(searchRequirements(requirements, "part two").map((r) => r.id)).toEqual(["a:3"]);
    expect(searchRequirements(requirements, "1 board oversight").map((r) => r.id)).toEqual(["a:1"]);
  });
});

describe("close search", () => {
  const ix = (...fields: (string | undefined)[]) => buildSearchIndex(fields);
  const governance = ix("CC-GOV-01", "Board accountability", "The board sets AI governance and reviews fairness.");

  it("treats hyphens and dashes as spaces", () => {
    expect(loosenText("third-party \u2010 a\u2013b")).toBe("third party   a b");
  });
  it("builds a normalised, loosened index of distinct words of 3 or more characters", () => {
    const index = ix("CC-GOV-01", undefined, "Résumé AI risk; risk review");
    expect(index.text).toBe("cc gov 01 \n resume ai risk; risk review");
    expect(index.words).toEqual(["gov", "resume", "risk", "review"]);
  });

  it("matches exactly with hyphens loosened on both sides", () => {
    expect(matchesExact("third-party", ix("Third Party risk"))).toBe(true);
    expect(matchesExact("third party", ix("Third-party vendors"))).toBe(true);
    expect(matchesExact("cc-gov-01", governance)).toBe(true);
    expect(matchesExact("cc gov 01", governance)).toBe(true);
    expect(matchesExact("cc\u2013gov\u201301", governance)).toBe(true);
    expect(matchesExact("governence", governance)).toBe(false);
    expect(matchesExact("", governance)).toBe(true);
  });
  it("matches a term of 3 characters or fewer only at the start of a word", () => {
    expect(matchesExact("gov", governance)).toBe(true);
    expect(matchesExact("gov", ix("AI governance"))).toBe(true);
    expect(matchesExact("rag", ix("Data storage and coverage"))).toBe(false);
    expect(matchesExact("rag", ix("RAG pipelines"))).toBe(true);
    expect(matchesExact("rag", ix("A ragged edge"))).toBe(true);
    expect(matchesExact("uat", ix("Model evaluation"))).toBe(false);
    expect(matchesExact("sla", ix("New legislation"))).toBe(false);
    expect(matchesExact("sla", ix("(SLA) terms"))).toBe(true);
    expect(matchesExact("ai", ix("Maintain the domain"))).toBe(false);
    expect(matchesExact("ai", ix("Generative AI"))).toBe(true);
    // Hyphens count as spaces, so a loosened id part starts a word.
    expect(matchesExact("cc gov", governance)).toBe(true);
  });
  it("keeps substring matching for terms of 4 or more characters, and for terms with a digit", () => {
    expect(matchesExact("over", governance)).toBe(true);
    expect(matchesExact("tora", ix("Data storage"))).toBe(true);
    expect(matchesExact("01", ix("CC-GOV-101"))).toBe(true);
    expect(matchesExact("v1", ix("Model v12"))).toBe(true);
    expect(matchesExact("a1", ix("Section 4a1"))).toBe(true);
  });
  it("applies the start-of-word rule to the exact step of close matching and of search", () => {
    expect(matchesClose("rag", ix("Data storage"))).toBe(false);
    const docs = [{ text: "Data storage" }, { text: "RAG pipelines" }];
    expect(searchItems(docs, "rag", (d) => ix(d.text)).items).toEqual([{ text: "RAG pipelines" }]);
    expect(searchItems([docs[0]], "rag", (d) => ix(d.text))).toEqual({ items: [], mode: "close" });
  });

  it("finds a word with a missing or wrong letter", () => {
    expect(matchesClose("governence", governance)).toBe(true);
    expect(matchesClose("goverance", governance)).toBe(true);
    expect(matchesClose("acountability", governance)).toBe(true);
  });
  it("finds a word with two letters swapped", () => {
    expect(matchesClose("fairenss", governance)).toBe(true);
    expect(matchesClose("baord", governance)).toBe(true);
  });
  it("finds a word still being typed, with a typo", () => {
    expect(matchesClose("governen", governance)).toBe(true);
    expect(matchesClose("acountab", governance)).toBe(true);
  });
  it("keeps to the edit budget", () => {
    // 4 to 7 characters allow 1 edit, 8 or more allow 2.
    expect(matchesClose("borad", ix("board"))).toBe(true);
    expect(matchesClose("brrad", ix("board"))).toBe(false);
    expect(matchesClose("goovernence", governance)).toBe(true);
    expect(matchesClose("goovernenze", governance)).toBe(false);
  });
  it("never matches a short term or a term with digits closely", () => {
    expect(matchesClose("rsk", ix("AI risk"))).toBe(false);
    expect(matchesClose("rsk", ix("AI rsk"))).toBe(true);
    expect(matchesClose("cc-gov-02", governance)).toBe(false);
    expect(matchesClose("1.3", ix("1.2 Inventory"))).toBe(false);
    expect(matchesClose("risk2", ix("AI risks"))).toBe(false);
  });
  it("requires the first letter to match", () => {
    expect(matchesClose("faitness", governance)).toBe(true);
    expect(matchesClose("gairness", governance)).toBe(false);
  });
  it("needs every term, each exact or close", () => {
    expect(matchesClose("board governence", governance)).toBe(true);
    expect(matchesClose("baord governence", governance)).toBe(true);
    expect(matchesClose("governence cyber", governance)).toBe(false);
    expect(matchesClose("thrid party", ix("Third-party providers"))).toBe(true);
  });

  const items = [
    { id: "a", index: ix("Fairness testing before deployment") },
    { id: "b", index: ix("Fairnes review of outcomes") },
    { id: "c", index: ix("Model inventory") },
  ];
  const search = (query: string) => {
    const result = searchItems(items, query, (item) => item.index);
    return { ids: result.items.map((item) => item.id), mode: result.mode };
  };

  it("returns every item for a blank query", () => {
    expect(search("")).toEqual({ ids: ["a", "b", "c"], mode: "all" });
    expect(search("   ")).toEqual({ ids: ["a", "b", "c"], mode: "all" });
  });
  it("returns only exact matches when there are any, even if others match closely", () => {
    expect(matchesClose("fairness", items[1].index)).toBe(true);
    expect(search("fairness")).toEqual({ ids: ["a"], mode: "exact" });
    expect(search("fairnes")).toEqual({ ids: ["a", "b"], mode: "exact" });
  });
  it("falls back to close matches, in input order, when nothing matches exactly", () => {
    expect(search("fairenss")).toEqual({ ids: ["a", "b"], mode: "close" });
    expect(search("invetnory")).toEqual({ ids: ["c"], mode: "close" });
  });
  it("returns nothing, in close mode, for nonsense", () => {
    expect(search("zzzzqqqq")).toEqual({ ids: [], mode: "close" });
  });
});

describe("close search on the real controls", () => {
  const cw = JSON.parse(readFileSync("dist/crosswalk.json", "utf8")) as Crosswalk;
  const indexes = new Map(cw.controls.map((c) => [c.id, buildSearchIndex([c.id, c.title, c.summary])]));
  const search = (query: string) => searchItems(cw.controls, query, (c) => indexes.get(c.id)!);

  it.each([
    ["fairnss", "CC-FAIR-01"],
    ["explainabilty", "CC-TRAN-02"],
    ["inventroy", "CC-INV-01"],
    ["thrid party", "CC-TPA-01"],
  ])("keeps the typo %s to a small, plausible set", (query, expected) => {
    const result = search(query);
    expect(result.mode).toBe("close");
    const ids = result.items.map((c) => c.id);
    expect(ids).toContain(expected);
    expect(ids.length).toBeLessThanOrEqual(10);
    expect(ids.length).toBeLessThan(cw.controls.length / 4);
  });
  it("finds nothing for nonsense", () => {
    expect(search("zzzzqqqq")).toEqual({ items: [], mode: "close" });
  });
});

describe("formatting", () => {
  it("formats ISO dates in day month year order", () => {
    expect(formatDate("2026-12-18")).toBe("18 December 2026");
    expect(formatDate("2025-01-05")).toBe("5 January 2025");
    expect(formatDate("2025-08")).toBe("August 2025");
  });
  it("returns anything else unchanged", () => {
    expect(formatDate("Q3 2026")).toBe("Q3 2026");
    expect(formatDate("2026-13-01")).toBe("2026-13-01");
    expect(formatDate(undefined)).toBe("");
  });
  it("pluralises counts", () => {
    expect(plural(1, "mapping")).toBe("1 mapping");
    expect(plural(0, "mapping")).toBe("0 mappings");
    expect(plural(2, "entry", "entries")).toBe("2 entries");
  });
  it("builds URL-safe anchors from ids", () => {
    expect(anchorId("req", "eu-ai-act:art-14")).toBe("req-eu-ai-act-art-14");
    expect(anchorId("req", "nist-ai-rmf:GOVERN-1.1")).toBe("req-nist-ai-rmf-GOVERN-1-1");
    expect(anchorId("req", "x:5(1)(a)")).toBe("req-x-5-1-a-");
  });
});
