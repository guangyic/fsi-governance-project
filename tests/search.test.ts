import { describe, expect, it } from "vitest";
import { buildSearchIndex, matchesRelated, searchItems, type SynonymGroups } from "@/lib/crosswalk";
import { matchesInMode, preferHyphenatedPhrases, quoteList } from "@/lib/search";
import { relatedTermsIn } from "@/lib/crosswalk";

const items = [
  { id: "CC-GOV-01", text: "Board accountability" },
  { id: "CC-DATA-01", text: "Data governance and access" },
  { id: "CC-TPA-02", text: "Third-party AI due diligence" },
  { id: "CC-TPA-03", text: "Third party contracts" },
  { id: "CC-MON-02", text: "A third review by the party that runs it" },
];
const indexOf = (item: (typeof items)[number]) => buildSearchIndex([item.id, item.text]);
const ids = (query: string) => {
  const found = searchItems(items, query, indexOf);
  return preferHyphenatedPhrases(found.items, query, indexOf).map((i) => i.id);
};

describe("preferHyphenatedPhrases", () => {
  it("keeps the items that hold a hyphenated term as one phrase", () => {
    // Loosened, "cc gov 01" splits into terms that CC-DATA-01 also holds ("access", "governance", "01").
    expect(searchItems(items, "CC-GOV-01", indexOf).items.map((i) => i.id)).toEqual(["CC-GOV-01", "CC-DATA-01"]);
    expect(ids("CC-GOV-01")).toEqual(["CC-GOV-01"]);
    expect(ids("cc-gov-01 board")).toEqual(["CC-GOV-01"]);
  });

  it("matches either spelling of a hyphenated phrase", () => {
    expect(ids("third-party")).toEqual(["CC-TPA-02", "CC-TPA-03"]);
  });

  it("leaves queries without a hyphenated term alone", () => {
    expect(ids("third party")).toEqual(["CC-TPA-02", "CC-TPA-03", "CC-MON-02"]);
    expect(ids("")).toHaveLength(items.length);
  });

  it("returns the items unchanged when none holds the phrase", () => {
    const found = searchItems(items, "party-third", indexOf).items;
    expect(preferHyphenatedPhrases(found, "party-third", indexOf)).toEqual(found);
    expect(found.length).toBeGreaterThan(0);
  });
});

describe("related search", () => {
  const groups: SynonymGroups = [
    ["rbac", "role based access control", "access control", "least privilege", "permission"],
    ["acl", "access control list"],
    ["rag", "retrieval augmented generation", "retrieval"],
    ["pii", "personal data"],
    ["llm", "large language model"],
  ];
  const ix = (text: string) => buildSearchIndex([text]);
  const docs = [
    { id: "acl", text: "Access control and protection of AI assets" },
    { id: "lp", text: "Least-privilege tool and data access" },
    { id: "store", text: "Data storage and leverage" },
    { id: "ret", text: "Retrieval of source documents" },
    { id: "board", text: "Board accountability" },
    { id: "pd", text: "Personal data protection" },
    { id: "typo", text: "The rbaq field" },
    { id: "lm", text: "Large language models in use" },
  ];
  const indexOf = (doc: (typeof docs)[number]) => ix(doc.text);
  /** Pass null to search without synonyms. */
  const search = (query: string, synonyms: SynonymGroups | null = groups) => {
    const result = searchItems(docs, query, indexOf, synonyms ? { synonyms } : undefined);
    return { ids: result.items.map((d) => d.id), mode: result.mode, related: result.related };
  };

  it("finds the phrases of an acronym's group, in any letter case", () => {
    expect(search("rbac")).toEqual({ ids: ["acl", "lp"], mode: "related", related: ["access control", "least privilege"] });
    expect(search("RBAC").ids).toEqual(["acl", "lp"]);
    expect(search("rbac,").ids).toEqual(["acl", "lp"]);
  });
  it("reads the longest phrase in the query first", () => {
    // "access control" alone would take the acl group and leave "role" and "based" to match exactly.
    expect(search("role based access control")).toEqual({
      ids: ["acl", "lp"],
      mode: "related",
      related: ["access control", "least privilege"],
    });
    expect(search("role-based access control").ids).toEqual(["acl", "lp"]);
  });
  it("matches phrases on word boundaries only", () => {
    // "rag" is inside "storage" and "leverage", and "pii" inside "xpiix": neither counts.
    expect(search("retrieval augmented generation")).toEqual({ ids: ["ret"], mode: "related", related: ["retrieval"] });
    expect(matchesRelated("retrieval augmented generation", ix("Data storage and leverage"), groups)).toBe(false);
    expect(matchesRelated("rag", ix("Data storage"), groups)).toBe(false);
    expect(matchesRelated("personal data", ix("xpiix records"), groups)).toBe(false);
    expect(matchesRelated("personal data", ix("PII records"), groups)).toBe(true);
  });
  it("matches a phrase's plural with a final s, typed or in the text", () => {
    expect(matchesRelated("rbac", ix("Access controls for models"), groups)).toBe(true);
    expect(matchesRelated("llms", ix("A large language model"), groups)).toBe(true);
    expect(matchesRelated("rbac", ix("Access controlled areas"), groups)).toBe(false);
  });
  it("still needs every other term to match exactly", () => {
    expect(matchesRelated("rbac protection", ix("Access control and protection of AI assets"), groups)).toBe(true);
    expect(matchesRelated("rbac board", ix("Access control and protection of AI assets"), groups)).toBe(false);
    expect(search("rbac tool").ids).toEqual(["lp"]);
    expect(search("rbac board").mode).toBe("close");
  });
  it("prefers exact matches to related ones", () => {
    expect(search("access control")).toEqual({ ids: ["acl"], mode: "exact", related: undefined });
    expect(search("retrieval")).toEqual({ ids: ["ret"], mode: "exact", related: undefined });
  });
  it("lets a short term that only sits inside other words fall through to related terms", () => {
    // "rag" is inside "storage" and "leverage" but starts no word, so it has no exact match.
    expect(search("rag")).toEqual({ ids: ["ret"], mode: "related", related: ["retrieval"] });
    expect(search("rag", null)).toEqual({ ids: [], mode: "close", related: undefined });
  });
  it("prefers related matches to close ones", () => {
    expect(search("rbac", null)).toEqual({ ids: ["typo"], mode: "close", related: undefined });
    expect(search("rbac").mode).toBe("related");
    expect(search("rbac").ids).not.toContain("typo");
  });
  it("skips the related tier when the query holds no synonym phrase", () => {
    expect(matchesRelated("acess", ix("Access control"), groups)).toBe(false);
    expect(search("acess")).toEqual(search("acess", null));
    expect(search("acess").mode).toBe("close");
    expect(search("zzzzqqqq")).toEqual({ ids: [], mode: "close", related: undefined });
  });
  it("lists the matched phrases by query phrase, then in group order, without the typed phrase", () => {
    expect(search("pii rbac").mode).toBe("close");
    const both = searchItems(
      [{ text: "Personal data and least privilege" }, { text: "PII under access control" }],
      "pii rbac",
      (d) => ix(d.text),
      { synonyms: groups },
    );
    expect(both.mode).toBe("related");
    expect(both.related).toEqual(["personal data", "access control", "least privilege"]);
    // A phrase that matched no returned item is left out ("permission", "role based access control").
    expect(search("least privilege data").related).toBeUndefined();
    expect(search("permission").related).toEqual(["access control", "least privilege"]);
  });
  it("behaves as before without synonyms", () => {
    expect(search("rbac", null)).toEqual({ ids: ["typo"], mode: "close", related: undefined });
    expect(search("retrieval augmented generation", null)).toEqual({ ids: [], mode: "close", related: undefined });
    expect(search("access control", null)).toEqual({ ids: ["acl"], mode: "exact", related: undefined });
  });
  it("names only the related terms that the given rows hold", () => {
    const byId = (id: string) => docs.find((d) => d.id === id)!;
    expect(relatedTermsIn("rbac", docs, indexOf, groups)).toEqual(["access control", "least privilege"]);
    // A filter that hides the "lp" row leaves only the term the "acl" row holds.
    expect(relatedTermsIn("rbac", [byId("acl")], indexOf, groups)).toEqual(["access control"]);
    expect(relatedTermsIn("rbac", [], indexOf, groups)).toEqual([]);
    expect(relatedTermsIn("board", docs, indexOf, groups)).toEqual([]);
  });
  it("tells which rows match in each mode", () => {
    expect(matchesInMode("all", "anything", ix("Board"))).toBe(true);
    expect(matchesInMode("exact", "board", ix("Board"))).toBe(true);
    expect(matchesInMode("close", "baord", ix("Board"))).toBe(true);
    expect(matchesInMode("related", "rbac", ix("Access control"))).toBe(true);
    expect(matchesInMode("related", "rbac", ix("Board"))).toBe(false);
  });
});

describe("quoteList", () => {
  it("quotes each term and joins them with the Oxford comma", () => {
    expect(quoteList(["a"])).toBe("\u201ca\u201d");
    expect(quoteList(["a", "b"])).toBe("\u201ca\u201d and \u201cb\u201d");
    expect(quoteList(["a", "b", "c"])).toBe("\u201ca\u201d, \u201cb\u201d, and \u201cc\u201d");
  });
});
