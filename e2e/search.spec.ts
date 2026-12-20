import { expect, test, type Page } from "@playwright/test";
import { anchorId, buildSearchIndex, filterByStages, matchesClose, matchesExact, searchItems } from "../lib/crosswalk";
import { matchesInMode, quoteList, relatedTermsWithSynonyms, searchWithSynonyms } from "../lib/search";
import { SYNONYM_GROUPS } from "../lib/search-synonyms";
import { crosswalk, expectAccessible, hydrated } from "./helpers";

// Typo-tolerant search on the two list pages: the control library and a framework's requirements.

/** Every text in the dataset: a typo absent from it cannot match anything exactly on any page. */
const everything = buildSearchIndex([JSON.stringify(crosswalk)]);

/**
 * A misspelling of a title word of 8 or more letters, made by swapping two adjacent letters after the first
 * two, that matches nothing in the dataset exactly. Undefined when the title has no such word.
 */
function typoOf(title: string): { word: string; typo: string } | undefined {
  for (const word of title.split(/[^A-Za-z]+/).filter((w) => w.length >= 8)) {
    for (let i = 2; i < word.length - 2; i++) {
      if (word[i].toLowerCase() === word[i + 1].toLowerCase()) continue;
      const typo = word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2);
      if (!matchesExact(typo, everything)) return { word, typo };
    }
  }
  return undefined;
}

const controlIndex = (c: (typeof crosswalk.controls)[number]) => buildSearchIndex([c.id, c.title, c.summary]);
const control = crosswalk.controls.find((c) => typoOf(c.title));
const controlTypo = control ? typoOf(control.title)! : undefined;

const framework =
  crosswalk.frameworks.find((f) => f.id === "mas-mindforge") ??
  [...crosswalk.frameworks].sort((a, b) => b.requirement_count - a.requirement_count)[0];
const requirement = crosswalk.requirements.filter((r) => r.framework_id === framework.id).find((r) => typoOf(r.title));
const requirementTypo = requirement ? typoOf(requirement.title)! : undefined;

/** Letters only, so it can never be a close spelling of a real word that starts the same way. */
const NONSENSE = "qxzvq wqzzk";

test.describe("close matching", () => {
  test("the control library shows close spellings when nothing matches exactly, and says so", async ({ page }) => {
    test.skip(!control, "no control title has a word long enough for a typo");
    const { word, typo } = controlTypo!;
    expect(matchesClose(typo, controlIndex(control!)), `${typo} is a close spelling of ${word}`).toBe(true);
    const expected = searchItems(crosswalk.controls, typo, controlIndex);
    expect(expected.mode).toBe("close");
    const total = crosswalk.controls.length;

    await page.goto("/controls/");
    await hydrated(page, { query: true });
    const search = page.getByLabel("Search controls");
    const count = page.getByTestId("control-count");
    const note = page.getByTestId("close-match-note");

    await search.fill(typo);
    await expect(page.locator(`a[data-control-id="${control!.id}"]`)).toBeVisible();
    await expect(page.getByTestId("control")).toHaveCount(expected.items.length);
    await expect(count).toContainText(`Showing ${expected.items.length} of ${total} controls.`);
    await expect(note).toHaveText(`No exact match. Showing close matches for \u201c${typo}\u201d.`);
    await expectAccessible(page);

    // An exact query shows no note.
    await search.fill(word);
    await expect(page.locator(`a[data-control-id="${control!.id}"]`)).toBeVisible();
    await expect(count).toContainText(/^Showing \d+ of \d+ controls\.$/);
    await expect(note).toHaveCount(0);

    // Nonsense matches nothing, closely or not.
    await search.fill(NONSENSE);
    await expect(page.getByTestId("control")).toHaveCount(0);
    await expect(count).toContainText(`Showing 0 of ${total} controls.`);
    await expect(page.getByText("No controls match these filters.")).toBeVisible();
    await expect(note).toHaveCount(0);
  });

  test("a framework's requirements show close spellings when nothing matches exactly, and say so", async ({ page }) => {
    test.skip(!requirement, "no requirement title has a word long enough for a typo");
    const { word, typo } = requirementTypo!;
    expect(matchesClose(typo, buildSearchIndex([requirement!.title])), `${typo} is a close spelling of ${word}`).toBe(true);
    const total = framework.requirement_count;

    await page.goto(`/frameworks/${framework.id}/`);
    await hydrated(page);
    const search = page.getByLabel("Search requirements");
    const count = page.getByTestId("requirement-count");
    const note = page.getByTestId("close-match-note");
    const row = page.locator(`#${anchorId("req", requirement!.id)}`);

    await search.fill(typo);
    await expect(row).toBeVisible();
    await expect(note).toHaveText(`No exact match. Showing close matches for \u201c${typo}\u201d.`);
    const shown = await page.getByTestId("requirement").count();
    await expect(count).toContainText(`Showing ${shown} of ${total} requirements.`);
    // The typo is in the row's title, which shows at rest, so the row has no "Match in details" hint.
    await expect(row.locator("> summary").getByTestId("match-hint")).toHaveCount(0);
    await expectAccessible(page);

    await search.fill(word);
    await expect(row).toBeVisible();
    await expect(count).toContainText(/^Showing \d+ of \d+ requirements\.$/);
    await expect(note).toHaveCount(0);

    await search.fill(NONSENSE);
    await expect(page.getByTestId("requirement")).toHaveCount(0);
    await expect(count).toContainText(`Showing 0 of ${total} requirements.`);
    await expect(page.getByText("No requirements match this search.")).toBeVisible();
    await expect(note).toHaveCount(0);
  });
});

/** The note's shape: one to three curly-quoted terms, joined with the Oxford comma. */
const RELATED_NOTE = /^\s*No exact match\. Showing related terms: \u201c[^\u201d]+\u201d((, \u201c[^\u201d]+\u201d, and| and) \u201c[^\u201d]+\u201d)?\.$/;

const controlTitle = new Map(crosswalk.controls.map((c) => [c.id, c.title]));
const unmappedReason = new Map(crosswalk.unmapped.map((u) => [u.requirement_id, u.reason]));
type Req = (typeof crosswalk.requirements)[number];
const mappingsOf = (r: Req) => crosswalk.mappings.filter((m) => m.requirement_id === r.id);
/** What a requirement row shows while it is closed, as RequirementsExplorer reads it. */
const atRestIndex = (r: Req) =>
  buildSearchIndex([r.ref, r.title, r.section, ...mappingsOf(r).flatMap((m) => [m.control_id, controlTitle.get(m.control_id)])]);
/** Everything a requirement row holds, with links to other frameworks hidden. */
const allIndex = (r: Req) =>
  buildSearchIndex([
    r.ref,
    r.title,
    r.section,
    ...mappingsOf(r).flatMap((m) => [m.control_id, controlTitle.get(m.control_id)]),
    r.summary,
    r.notes,
    unmappedReason.get(r.id),
    ...mappingsOf(r).map((m) => m.rationale),
  ]);

const frameworkRequirements = crosswalk.requirements.filter((r) => r.framework_id === framework.id);
/** The first phrase of the synonym list that finds related requirements, and nothing exact, on the framework's page. */
const relatedQuery = SYNONYM_GROUPS.flat()
  .map((phrase) => ({ phrase, result: searchWithSynonyms(frameworkRequirements, phrase, allIndex) }))
  .find(({ result }) => result.mode === "related" && result.items.length > 0);

test.describe("related terms", () => {
  test("the control library finds related terms for an acronym, and says so", async ({ page }) => {
    const expected = searchWithSynonyms(crosswalk.controls, "RBAC", controlIndex);
    expect(expected.mode).toBe("related");
    expect(expected.items.map((c) => c.id)).toContain("CC-SEC-03");
    const total = crosswalk.controls.length;

    await page.goto("/controls/");
    await hydrated(page, { query: true });
    const search = page.getByLabel("Search controls");
    const count = page.getByTestId("control-count");
    const note = page.getByTestId("related-match-note");

    await search.fill("RBAC");
    await expect(page.locator('a[data-control-id="CC-SEC-03"]')).toBeVisible();
    await expect(page.getByTestId("control")).toHaveCount(expected.items.length);
    await expect(count).toContainText(`Showing ${expected.items.length} of ${total} controls.`);
    await expect(note).toHaveText(RELATED_NOTE);
    await expect(note).toHaveText(`No exact match. Showing related terms: ${quoteList(expected.related!.slice(0, 3))}.`);
    await expect(page.getByTestId("close-match-note")).toHaveCount(0);
    await expectAccessible(page);

    // An exact query shows neither note.
    await search.fill("access control");
    await expect(page.locator('a[data-control-id="CC-SEC-03"]')).toBeVisible();
    await expect(count).toContainText(/^Showing \d+ of \d+ controls\.$/);
    await expect(note).toHaveCount(0);
    await expect(page.getByTestId("close-match-note")).toHaveCount(0);
  });

  test("with a stage selected, the control library names only the related terms its visible rows hold", async ({ page }) => {
    // The first phrase and stage for which the stage hides every row that holds one of the related terms.
    const pick = SYNONYM_GROUPS.flat()
      .map((phrase) => ({ phrase, found: searchWithSynonyms(crosswalk.controls, phrase, controlIndex) }))
      .filter(({ found }) => found.mode === "related")
      .flatMap(({ phrase, found }) =>
        crosswalk.lifecycle_stages.map((stage) => {
          const visible = filterByStages(found.items, [stage.id]);
          return { phrase, stage, visible, all: found.related!, shown: relatedTermsWithSynonyms(phrase, visible, controlIndex) };
        }),
      )
      .find((x) => x.visible.length > 0 && x.shown.length > 0 && x.shown.length < x.all.length);
    test.skip(!pick, "no stage hides a related term in this dataset");
    const { phrase, stage, visible, all, shown } = pick!;

    await page.goto(`/controls/?stage=${stage.id}`);
    await hydrated(page, { query: true });
    await page.getByLabel("Search controls").fill(phrase);
    await expect(page.getByTestId("control")).toHaveCount(visible.length);
    const note = page.getByTestId("related-match-note");
    await expect(note).toHaveText(`No exact match. Showing related terms: ${quoteList(shown.slice(0, 3))}.`);
    for (const hidden of all.filter((t) => !shown.includes(t))) await expect(note).not.toContainText(`\u201c${hidden}\u201d`);
  });

  test("a framework's requirements find related terms, and say so", async ({ page }) => {
    test.skip(!relatedQuery, `no synonym finds related requirements in ${framework.id}`);
    const { phrase, result } = relatedQuery!;
    const total = framework.requirement_count;

    await page.goto(`/frameworks/${framework.id}/`);
    await hydrated(page);
    const search = page.getByLabel("Search requirements");
    const count = page.getByTestId("requirement-count");
    const note = page.getByTestId("related-match-note");

    await search.fill(phrase);
    await expect(page.getByTestId("requirement")).toHaveCount(result.items.length);
    await expect(count).toContainText(`Showing ${result.items.length} of ${total} requirements.`);
    await expect(note).toHaveText(RELATED_NOTE);
    await expect(note).toHaveText(`No exact match. Showing related terms: ${quoteList(result.related!.slice(0, 3))}.`);
    await expect(page.getByTestId("close-match-note")).toHaveCount(0);

    // "Match in details" marks the rows whose visible text holds no related term.
    for (const r of result.items) {
      const hint = page.locator(`#${anchorId("req", r.id)} > summary`).getByTestId("match-hint");
      await expect(hint, r.id).toHaveCount(matchesInMode("related", phrase, atRestIndex(r)) ? 0 : 1);
    }
    await expectAccessible(page);

    await search.fill("");
    await expect(count).toContainText(`Showing ${total} of ${total} requirements.`);
    await expect(note).toHaveCount(0);
  });
});

test.describe("the search box", () => {
  const cases = [
    { path: "/controls/", label: "Search controls", query: true, content: '[data-testid="control-count"]' },
    { path: `/frameworks/${framework.id}/`, label: "Search requirements", query: false, content: "#requirements-list" },
  ];

  async function measure(page: Page, label: string, content: string) {
    return page.getByLabel(label).evaluate((input, content) => {
      // The toolbar is the row that holds the search box's wrapper.
      const toolbar = input.parentElement!.parentElement!;
      const first = toolbar.querySelector("a[href], button, input, select, textarea, summary, [tabindex]");
      const box = input.getBoundingClientRect();
      return {
        first: first === input,
        height: box.height,
        width: box.width,
        contentWidth: document.querySelector(content)!.getBoundingClientRect().width,
        placeholder: (input as HTMLInputElement).placeholder,
      };
    }, content);
  }

  for (const c of cases) {
    test(`on ${c.path} it comes first, is at least 40px tall, and spans the content on phones`, async ({ page }, testInfo) => {
      await page.goto(c.path);
      await hydrated(page, { query: c.query });
      const m = await measure(page, c.label, c.content);
      expect(m.first, "first focusable control of the toolbar").toBe(true);
      expect(m.height).toBeGreaterThanOrEqual(40);
      expect(m.placeholder).toMatch(/^Search \d+ (controls|requirements) by keyword or ID$/);
      if (testInfo.project.name === "mobile") {
        expect(m.height).toBeGreaterThanOrEqual(44);
        expect(Math.abs(m.width - m.contentWidth), `search box ${m.width}px, content ${m.contentWidth}px`).toBeLessThanOrEqual(1);
      } else {
        // From sm up it is wider than the old 20rem box.
        expect(m.width).toBeGreaterThan(320);
      }
    });
  }
});
