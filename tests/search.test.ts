import { describe, expect, it } from "vitest";
import { buildSearchIndex, searchItems } from "@/lib/crosswalk";
import { preferHyphenatedPhrases } from "@/lib/search";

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
