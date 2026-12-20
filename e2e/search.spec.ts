import { expect, test, type Page } from "@playwright/test";
import { anchorId, buildSearchIndex, matchesClose, matchesExact, searchItems } from "../lib/crosswalk";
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
