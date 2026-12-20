import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { anchorId, buildSearchIndex, matchesExact } from "@/lib/crosswalk";
import { searchHref } from "@/lib/site";
import {
  SITE_SEARCH_GROUPS,
  buildSitePool,
  createSiteSearch,
  primaryMatchesFirst,
  searchFields,
  sitePoolSource,
  type SiteSearchEntry,
} from "@/lib/site-search";
import type { Crosswalk } from "@/lib/types";

const cw = JSON.parse(readFileSync("dist/crosswalk.json", "utf8")) as Crosswalk;
const pool = buildSitePool(sitePoolSource(cw));
const search = createSiteSearch(pool);
const risks = cw.risk_taxonomies.flatMap((t) => t.risks);

describe("buildSitePool", () => {
  it("holds every control, requirement, framework, and risk once, in group order and data order", () => {
    expect(pool).toHaveLength(cw.controls.length + cw.requirements.length + cw.frameworks.length + risks.length);
    expect(new Set(pool.map((e) => e.key)).size).toBe(pool.length);
    const kinds = pool.map((e) => e.kind);
    const order = SITE_SEARCH_GROUPS.map((g) => g.kind);
    expect([...kinds].sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(kinds);
    expect(pool.filter((e) => e.kind === "controls").map((e) => e.code)).toEqual(cw.controls.map((c) => c.id));
    expect(pool.filter((e) => e.kind === "requirements").map((e) => e.code)).toEqual(cw.requirements.map((r) => r.ref));
  });

  it("links each item to the page and anchor the site already uses", () => {
    const c = cw.controls[0];
    const r = cw.requirements[0];
    const f = cw.frameworks[0];
    const byKey = new Map(pool.map((e) => [e.key, e]));
    expect(byKey.get(`control:${c.id}`)!.href).toBe(`/controls/${c.id}/`);
    const req = byKey.get(`requirement:${r.id}`)!;
    expect(req.href).toBe(`/frameworks/${r.framework_id}/#${anchorId("req", r.id)}`);
    expect(req.framework).toBe(cw.frameworks.find((x) => x.id === r.framework_id)!.short_name);
    expect(byKey.get(`framework:${f.id}`)!.href).toBe(`/frameworks/${f.id}/`);
    if (risks.length > 0) expect(byKey.get(`risk:${risks[0].id}`)!.href).toBe(`/risks/#${anchorId("risk", risks[0].id)}`);
  });

  it("ships only the fields that are searched or shown", () => {
    const src = sitePoolSource(cw);
    expect(Object.keys(src.controls[0]).sort()).toEqual(["id", "summary", "title"]);
    expect(Object.keys(src.frameworks[0]).sort()).toEqual(["id", "jurisdiction", "name", "publisher", "short_name"]);
    expect(JSON.stringify(src)).not.toContain(cw.mappings[0].rationale);
  });
});

describe("primaryMatchesFirst", () => {
  const items = [
    { id: "a", name: "Board", body: "fairness reviews" },
    { id: "b", name: "Fairness testing", body: "tests" },
    { id: "c", name: "Data", body: "fairness data" },
    { id: "d", name: "Fairness metrics", body: "metrics" },
  ];
  const primary = (i: (typeof items)[number]) => buildSearchIndex([i.name]);

  it("puts name matches first and keeps data order within each part", () => {
    expect(primaryMatchesFirst(items, "fairness", "exact", primary).map((i) => i.id)).toEqual(["b", "d", "a", "c"]);
  });
  it("uses the mode's own matching", () => {
    expect(primaryMatchesFirst(items, "fairnes", "close", primary).map((i) => i.id)).toEqual(["b", "d", "a", "c"]);
  });
  it("leaves the order alone with no query", () => {
    expect(primaryMatchesFirst(items, "", "all", primary)).toEqual(items);
  });
});

describe("createSiteSearch", () => {
  const ids = (query: string, kind: SiteSearchEntry["kind"]) =>
    search(query).groups.find((g) => g.kind === kind)?.items.map((e) => e.code ?? e.title) ?? [];

  it("returns no results for a blank query", () => {
    expect(search("  ")).toEqual({ mode: "all", total: 0, groups: [] });
  });

  it("finds a control by its id, first", () => {
    const c = cw.controls[cw.controls.length - 1];
    const found = search(c.id);
    expect(found.mode).toBe("exact");
    expect(ids(c.id, "controls")[0]).toBe(c.id);
    // Loosened, the id's parts would match other controls; the hyphenated phrase keeps only this one.
    expect(ids(c.id, "controls")).toEqual([c.id]);
  });

  it("searches the whole pool in one mode, with groups in order and no empty group", () => {
    const found = search("RBAC");
    expect(found.mode).toBe("related");
    expect(found.related).toContain("access control");
    expect(found.groups.length).toBeGreaterThan(0);
    expect(found.groups.every((g) => g.items.length > 0)).toBe(true);
    const order = SITE_SEARCH_GROUPS.map((g) => g.kind);
    expect(found.groups.map((g) => order.indexOf(g.kind))).toEqual([...found.groups.map((g) => order.indexOf(g.kind))].sort());
    expect(found.total).toBe(found.groups.reduce((n, g) => n + g.items.length, 0));
    expect(ids("rbac", "controls")).toContain("CC-SEC-03");
  });

  it("finds a framework by short name, publisher, or jurisdiction", () => {
    const f = cw.frameworks.find((x) => x.id === "eu-ai-act") ?? cw.frameworks[0];
    expect(ids(f.short_name, "frameworks")).toContain(f.short_name);
    expect(ids(f.jurisdiction, "frameworks")).toContain(f.short_name);
  });

  it("finds a risk by id", () => {
    if (risks.length === 0) return;
    expect(ids(risks[0].id, "risks")[0]).toBe(risks[0].id);
  });

  it("orders each group with title matches before summary-only matches", () => {
    const found = search("fairness");
    for (const g of found.groups) {
      const inName = g.items.map((e) => /fairness/i.test(`${e.code ?? ""} ${e.title}`));
      const firstSummaryOnly = inName.indexOf(false);
      if (firstSummaryOnly >= 0) expect(inName.slice(firstSummaryOnly).every((x) => !x), g.kind).toBe(true);
    }
  });

  it("adds related matches for a kind with no exact match, beside the exact matches of the others", () => {
    const found = search("role based access");
    expect(found.mode).toBe("exact");
    const controls = found.groups.find((g) => g.kind === "controls")!;
    const requirements = found.groups.find((g) => g.kind === "requirements")!;
    expect(controls.items.map((e) => e.code)).toContain("CC-SEC-03");
    expect(controls.related).toContain("access control");
    expect(controls.related).not.toContain("role based access");
    // The requirements that hold the phrase exactly stay exact, with no related ones mixed in.
    expect(requirements.related).toBeUndefined();
    expect(requirements.items.length).toBeGreaterThan(0);
    expect(requirements.items.every((e) => matchesExact("role based access", buildSearchIndex(searchFields(e))))).toBe(true);
    expect(found.total).toBe(found.groups.reduce((n, g) => n + g.items.length, 0));
  });

  it("keeps one global mode when nothing matches exactly, and adds no notes to exact results", () => {
    const rbac = search("rbac");
    expect(rbac.mode).toBe("related");
    expect(rbac.groups.every((g) => g.related === undefined)).toBe(true);
    expect(rbac.groups.map((g) => g.kind)).toEqual(["controls", "requirements"]);
    expect(rbac.total).toBe(16);
    const fairness = search("fairness");
    expect(fairness.mode).toBe("exact");
    expect(fairness.groups.every((g) => g.related === undefined)).toBe(true);
  });

  it("never mixes tiers inside a kind and never adds close spellings", () => {
    const tiny = createSiteSearch([
      { kind: "controls", key: "c1", code: "C1", title: "Access control", summary: "", href: "/c1/" },
      { kind: "controls", key: "c2", code: "C2", title: "RBAC roles", summary: "", href: "/c2/" },
      { kind: "requirements", key: "r1", code: "R1", title: "Least privilege", summary: "", href: "/r1/" },
      { kind: "risks", key: "k1", code: "K1", title: "Rbca typo", summary: "", href: "/k1/" },
    ]);
    const found = tiny("rbac");
    expect(found.mode).toBe("exact");
    // Controls: only the exact hit, though C1 is a related match. Requirements: related. Risks: no close spelling.
    expect(found.groups.map((g) => [g.kind, g.items.map((e) => e.key), g.related])).toEqual([
      ["controls", ["c2"], undefined],
      ["requirements", ["r1"], ["least privilege"]],
    ]);
    expect(found.total).toBe(2);
  });

  it("shows nothing for nonsense", () => {
    expect(search("qxzvq wqzzk").total).toBe(0);
  });
});

describe("searchHref", () => {
  it("opens the bare page for a blank query and encodes the text otherwise", () => {
    expect(searchHref("  ")).toBe("/search/");
    expect(searchHref(" rbac ")).toBe("/search/?q=rbac");
    expect(searchHref("third party & co")).toBe("/search/?q=third+party+%26+co");
  });
});
