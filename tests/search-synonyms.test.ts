import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSearchIndex, loosenText, normaliseText, type SearchIndex } from "@/lib/crosswalk";
import { searchWithSynonyms } from "@/lib/search";
import { SYNONYM_GROUPS } from "@/lib/search-synonyms";
import type { Crosswalk } from "@/lib/types";

const cw = JSON.parse(readFileSync("dist/crosswalk.json", "utf8")) as Crosswalk;

/** The text of the dataset the list is built from, normalised and loosened the way search reads it. */
const vocabulary = loosenText(
  normaliseText(
    [
      ...cw.controls.flatMap((c) => [c.id, c.title, c.summary, ...(c.evidence_examples ?? [])]),
      ...cw.requirements.flatMap((r) => [r.ref, r.title, r.summary, r.section]),
      ...cw.mappings.map((m) => m.rationale),
      ...cw.domains.flatMap((d) => [d.name, d.description]),
      JSON.stringify(cw.risk_taxonomies),
    ]
      .filter(Boolean)
      .join("\n"),
  ),
);

/** On word boundaries, or as a plural with a final "s", the way related search matches a phrase. */
function occurs(phrase: string, text: string): boolean {
  const words = phrase.split(" ").join("[^\\S\\n]+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${words}s?(?![\\p{L}\\p{N}])`, "u").test(text);
}

// The same fields the control library and a framework's requirements list search (links hidden).
const controlIndex = new Map(cw.controls.map((c) => [c.id, buildSearchIndex([c.id, c.title, c.summary])]));
const controlTitle = new Map(cw.controls.map((c) => [c.id, c.title]));
const unmappedReason = new Map(cw.unmapped.map((u) => [u.requirement_id, u.reason]));
const requirementIndex = new Map<string, SearchIndex>(
  cw.requirements.map((r) => {
    const mappings = cw.mappings.filter((m) => m.requirement_id === r.id);
    return [
      r.id,
      buildSearchIndex([
        r.ref,
        r.title,
        r.section,
        ...mappings.flatMap((m) => [m.control_id, controlTitle.get(m.control_id)]),
        r.summary,
        r.notes,
        unmappedReason.get(r.id),
        ...mappings.map((m) => m.rationale),
      ]),
    ];
  }),
);
const searchControls = (query: string) => searchWithSynonyms(cw.controls, query, (c) => controlIndex.get(c.id)!);
const searchRequirements = (query: string) => searchWithSynonyms(cw.requirements, query, (r) => requirementIndex.get(r.id)!);

describe("SYNONYM_GROUPS", () => {
  it("writes every phrase normalised: lower case, no hyphens or punctuation, single spaces", () => {
    for (const phrase of SYNONYM_GROUPS.flat()) {
      expect(phrase, phrase).toMatch(/^[a-z0-9]+( [a-z0-9]+)*$/);
      expect(loosenText(normaliseText(phrase)), phrase).toBe(phrase);
    }
  });

  it("never lists a phrase twice", () => {
    const seen = new Map<string, number>();
    SYNONYM_GROUPS.forEach((group, i) => {
      for (const phrase of group) {
        expect(seen.get(phrase), `"${phrase}" in groups ${seen.get(phrase)} and ${i}`).toBeUndefined();
        seen.set(phrase, i);
      }
    });
  });

  it("gives every group at least two phrases, one of which occurs in the data", () => {
    for (const group of SYNONYM_GROUPS) {
      expect(group.length, group.join(", ")).toBeGreaterThanOrEqual(2);
      expect(
        group.some((phrase) => occurs(phrase, vocabulary)),
        `no phrase of [${group.join(", ")}] occurs in the data`,
      ).toBe(true);
    }
  });

  it.each(["rbac", "RBAC", "role based access control", "Role-based access control"])(
    "finds CC-SEC-03 in the control library for %s",
    (query) => {
      expect(searchControls(query).items.map((c) => c.id)).toContain("CC-SEC-03");
    },
  );

  it.each(["rag", "uat", "sla"])("finds %s only where it starts a word, or else by related terms", (term) => {
    const startsWord = new RegExp(`(?<![\\p{L}\\p{N}])${term}`, "u");
    const controls = searchControls(term);
    const requirements = searchRequirements(term);
    // Before the start-of-word rule, "rag" matched "storage", "uat" matched "evaluation", and "sla" matched
    // "legislation", so the exact tier answered and the related tier never ran.
    for (const { mode, texts } of [
      { mode: controls.mode, texts: controls.items.map((c) => controlIndex.get(c.id)!.text) },
      { mode: requirements.mode, texts: requirements.items.map((r) => requirementIndex.get(r.id)!.text) },
    ]) {
      if (mode === "exact") for (const text of texts) expect(text).toMatch(startsWord);
      else expect(["related", "close"]).toContain(mode);
    }
  });

  it("names the related terms that matched", () => {
    const result = searchControls("rbac");
    expect(result.mode).toBe("related");
    expect(result.related).toContain("access control");
    expect(result.related).not.toContain("rbac");
  });

  it("finds something, but not too much, for every phrase of every group", () => {
    const controlLimit = cw.controls.length / 3;
    const requirementLimit = cw.requirements.length / 3;
    for (const phrase of SYNONYM_GROUPS.flat()) {
      const controls = searchControls(phrase).items.length;
      const requirements = searchRequirements(phrase).items.length;
      expect(controls + requirements, `"${phrase}" finds nothing`).toBeGreaterThan(0);
      expect(controls, `"${phrase}" finds ${controls} controls`).toBeLessThanOrEqual(controlLimit);
      expect(requirements, `"${phrase}" finds ${requirements} requirements`).toBeLessThanOrEqual(requirementLimit);
    }
  });
});
