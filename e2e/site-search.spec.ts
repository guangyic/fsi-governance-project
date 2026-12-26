import { expect, test, type Page } from "@playwright/test";
import { anchorId, buildSearchIndex, matchesExact, plural } from "../lib/crosswalk";
import { quoteList } from "../lib/search";
import { buildSitePool, createSiteSearch, sitePoolSource } from "../lib/site-search";
import { allRisks, crosswalk, expectAccessible, expectNoHorizontalOverflow, hydrated, sampleControl, sampleFramework } from "./helpers";

// Site-wide search: the header control on every page, and the results page at /search/?q=...
// Every query and expectation comes from dist/crosswalk.json, searched with the same code as the page.

const search = createSiteSearch(buildSitePool(sitePoolSource(crosswalk)));

/** The pages the smoke tests visit, with a framework and a control page. */
const PAGES = [
  "/",
  "/frameworks/",
  `/frameworks/${sampleFramework.id}/`,
  "/matrix/",
  "/gap/",
  "/controls/",
  `/controls/${sampleControl.id}/`,
  "/risks/",
  "/guide/",
  "/about/",
  "/downloads/",
  "/methodology/",
];

const group = (page: Page, kind: string) => page.locator(`[data-testid="search-group"][data-kind="${kind}"]`);
const results = (page: Page, kind: string) => group(page, kind).getByTestId("search-result");
const box = (page: Page) => page.getByLabel("Search the crosswalk");

async function open(page: Page, query?: string) {
  await page.goto(query === undefined ? "/search/" : `/search/?q=${encodeURIComponent(query)}`);
  await hydrated(page, { query: true });
}

/** Every text in the dataset: a word absent from it cannot match anything exactly. */
const everything = buildSearchIndex([JSON.stringify(crosswalk)]);

/** A misspelling of a control title word of 8 or more letters that matches nothing exactly. */
function typo(): string | undefined {
  for (const c of crosswalk.controls) {
    for (const word of c.title.split(/[^A-Za-z]+/).filter((w) => w.length >= 8)) {
      for (let i = 2; i < word.length - 2; i++) {
        if (word[i].toLowerCase() === word[i + 1].toLowerCase()) continue;
        const t = word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2);
        if (!matchesExact(t, everything)) return t;
      }
    }
  }
  return undefined;
}

/** A word of a requirement's title, and that requirement, where it shows within the first 20 requirement results. */
function requirementByTitleWord() {
  for (const r of crosswalk.requirements) {
    for (const word of r.title.split(/[^A-Za-z]+/).filter((w) => w.length >= 7)) {
      const found = search(word);
      const reqs = found.groups.find((g) => g.kind === "requirements")?.items ?? [];
      const at = reqs.findIndex((e) => e.key === `requirement:${r.id}`);
      if (found.mode === "exact" && at >= 0 && at < 5) return { r, word, at };
    }
  }
  return undefined;
}

/** A query whose results include a group of more than 20. */
const broad = ["risk", "data", "model", "system", "governance"]
  .map((q) => ({ q, found: search(q) }))
  .map(({ q, found }) => ({ q, group: found.groups.find((g) => g.items.length > 20) }))
  .find((x) => x.group);

const NONSENSE = "qxzvq wqzzk";

test.describe("header search", () => {
  test("is on every page: a field from lg up, a link below", async ({ page, isMobile }) => {
    test.setTimeout(120_000);
    for (const path of PAGES) {
      await page.goto(path);
      const header = page.locator("body > header");
      if (isMobile) {
        await expect(header.getByRole("link", { name: "Search", exact: true }), path).toBeVisible();
        await expect(header.getByRole("search"), path).toBeHidden();
      } else {
        await expect(header.getByRole("search").getByRole("searchbox", { name: "Search the site" }), path).toBeVisible();
        await expect(header.getByRole("link", { name: "Search", exact: true }), path).toHaveCount(0);
      }
      // Not a navigation item.
      await expect(page.getByRole("navigation", { name: "Primary" }).getByText("Search"), path).toHaveCount(0);
    }
  });

  test("from 1024px, submitting the field opens the results, and a blank field opens the search page", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto("/controls/");
    await hydrated(page, { query: true });
    const field = page.getByRole("search").getByRole("searchbox", { name: "Search the site" });
    await expect(field).toHaveAttribute("placeholder", "Search");
    await expect(field).not.toBeFocused();
    await field.fill("rbac");
    await field.press("Enter");
    await expect(page).toHaveURL(/\/search\/\?q=rbac$/);
    await hydrated(page, { query: true });
    await expect(page.locator("h1")).toHaveText("Search");
    await expect(box(page)).toHaveValue("rbac");
    expect(await page.getByTestId("search-result").count()).toBeGreaterThan(0);
    // The search page has its own box, so the header shows no second one.
    await expect(page.locator("body > header").getByRole("search")).toHaveCount(0);

    await page.goto("/about/");
    await hydrated(page);
    await page.getByRole("search").getByRole("searchbox", { name: "Search the site" }).press("Enter");
    await expect(page).toHaveURL(/\/search\/$/);
  });

  for (const width of [1023, 768, 390]) {
    test(`at ${width}px it is a link of at least 44 by 44px to the search page`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await hydrated(page);
      const header = page.locator("body > header");
      await expect(header.getByRole("search")).toBeHidden();
      const link = header.getByRole("link", { name: "Search", exact: true });
      await expect(link).toHaveAttribute("href", "/search/");
      const b = (await link.boundingBox())!;
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      await link.click();
      await expect(page).toHaveURL(/\/search\/$/);
      await hydrated(page, { query: true });
      await expect(box(page)).toBeFocused();
      await expect(header.getByRole("link", { name: "Search", exact: true })).toHaveCount(0);
    });
  }
});

test.describe("search page", () => {
  test("the exported page shows the box and the prompt before it runs", async ({ request }) => {
    const html = await (await request.get("/search/")).text();
    expect(html).toContain("Search controls, requirements, frameworks, and risks");
    expect(html).toContain("Type a word, an ID, or a reference");
    expect(html).toContain("<title>Search |");
  });

  test("with no query it focuses the box and shows a prompt and no results", async ({ page }) => {
    await open(page);
    await expect(box(page)).toBeFocused();
    await expect(page.getByTestId("search-count")).toHaveText(
      "Type a word, an ID, or a reference to search controls, requirements, frameworks, and risks.",
    );
    await expect(page.getByTestId("search-group")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Primary" }).locator('[aria-current="page"]')).toHaveCount(0);
  });

  test("a control id returns that control first, and its link opens the control", async ({ page }) => {
    const found = search(sampleControl.id);
    await open(page, sampleControl.id);
    await expect(page.getByTestId("search-count")).toHaveText(`${plural(found.total, "result")} for \u201c${sampleControl.id}\u201d.`);
    const first = results(page, "controls").first();
    await expect(first).toHaveAttribute("href", `/controls/${sampleControl.id}/`);
    await expect(first).toContainText(sampleControl.title);
    // Groups come in a fixed order, each with its count.
    const kinds = await page.getByTestId("search-group").evaluateAll((els) => els.map((el) => el.getAttribute("data-kind")));
    expect(kinds).toEqual(found.groups.map((g) => g.kind));
    await expect(group(page, "controls").getByRole("heading", { level: 2 })).toHaveText(`Controls ${found.groups[0].items.length}`);
    await first.click();
    await expect(page).toHaveURL(new RegExp(`/controls/${sampleControl.id}/$`));
    await expect(page.locator("h1")).toContainText(sampleControl.title);
  });

  test("a requirement title word finds the requirement, and its link opens that row on the framework page", async ({ page }) => {
    const pick = requirementByTitleWord();
    test.skip(!pick, "no requirement title word finds its requirement near the top");
    const { r, word, at } = pick!;
    const fw = crosswalk.frameworks.find((f) => f.id === r.framework_id)!;
    await open(page, word);
    const link = results(page, "requirements").nth(at);
    const href = `/frameworks/${r.framework_id}/#${anchorId("req", r.id)}`;
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toContainText(r.title);
    await expect(link).toContainText(fw.short_name);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    await hydrated(page);
    const row = page.locator(`#${anchorId("req", r.id)}`);
    await expect(row).toHaveAttribute("open", "");
    await expect(row).toBeInViewport();
  });

  test("a framework short name returns the framework", async ({ page }) => {
    await open(page, sampleFramework.short_name);
    await expect(results(page, "frameworks").filter({ hasText: sampleFramework.short_name }).first()).toHaveAttribute(
      "href",
      `/frameworks/${sampleFramework.id}/`,
    );
  });

  test("a risk id returns the risk, and its link opens that risk row", async ({ page }) => {
    test.skip(allRisks.length === 0, "no risks in this dataset");
    const risk = allRisks[Math.floor(allRisks.length / 2)];
    await open(page, risk.id);
    const first = results(page, "risks").first();
    await expect(first).toHaveAttribute("href", `/risks/#${anchorId("risk", risk.id)}`);
    await expect(first).toContainText(risk.title);
    await first.click();
    await expect(page).toHaveURL(new RegExp(`/risks/#${anchorId("risk", risk.id)}$`));
    await hydrated(page, { query: true });
    await expect(page.locator(`#${anchorId("risk", risk.id)}`)).toHaveAttribute("open", "");
  });

  test("an acronym shows related terms, and says so", async ({ page }) => {
    const found = search("RBAC");
    expect(found.mode).toBe("related");
    await open(page, "RBAC");
    await expect(page.getByTestId("related-match-note")).toHaveText(
      `No exact match. Showing related terms: ${quoteList(found.related!.slice(0, 3))}.`,
    );
    await expect(page.getByTestId("search-count")).toContainText(`${plural(found.total, "result")} for \u201cRBAC\u201d.`);
    await expect(page.getByTestId("search-result")).toHaveCount(found.groups.reduce((n, g) => n + Math.min(g.items.length, 20), 0));
    await expectAccessible(page);
  });

  test("a phrase with exact matches in one kind still shows related matches in a kind with none", async ({ page }) => {
    const query = "role based access";
    const found = search(query);
    const controls = found.groups.find((g) => g.kind === "controls")!;
    expect(found.mode).toBe("exact");
    expect(controls.related!.length).toBeGreaterThan(0);
    await open(page, query);
    // The status line counts everything shown and carries no note; the note sits under the Controls heading.
    await expect(page.getByTestId("search-count")).toHaveText(`${plural(found.total, "result")} for \u201c${query}\u201d.`);
    await expect(group(page, "controls").getByTestId("related-match-note")).toHaveText(
      `No exact match. Showing related terms: ${quoteList(controls.related!.slice(0, 3))}.`,
    );
    await expect(group(page, "controls").locator('a[href="/controls/CC-SEC-03/"]')).toBeVisible();
    await expect(group(page, "requirements").getByTestId("search-result").first()).toBeVisible();
    await expect(group(page, "requirements").getByTestId("related-match-note")).toHaveCount(0);
    await expect(page.getByTestId("related-match-note")).toHaveCount(found.groups.filter((g) => g.related).length);
    await expectAccessible(page);
  });

  test("a typo shows close matches, and says so", async ({ page }) => {
    const t = typo();
    test.skip(!t, "no control title has a word long enough for a typo");
    expect(search(t!).mode).toBe("close");
    await open(page, t);
    await expect(page.getByTestId("close-match-note")).toHaveText(`No exact match. Showing close matches for \u201c${t}\u201d.`);
    expect(await page.getByTestId("search-result").count()).toBeGreaterThan(0);
  });

  test("nonsense shows the empty message", async ({ page }) => {
    await open(page, NONSENSE);
    await expect(page.getByTestId("search-count")).toHaveText(`Nothing matches \u201c${NONSENSE}\u201d. Try a shorter or different word.`);
    await expect(page.getByTestId("search-group")).toHaveCount(0);
    await expectAccessible(page);
  });

  test("typing updates the results and the q parameter without adding history entries", async ({ page }) => {
    await open(page);
    const before = await page.evaluate(() => history.length);
    await box(page).pressSequentially("fairness");
    await expect(page).toHaveURL(/\/search\/\?q=fairness$/);
    await expect(page.getByTestId("search-count")).toHaveText(`${plural(search("fairness").total, "result")} for \u201cfairness\u201d.`);
    expect(await page.evaluate(() => history.length)).toBe(before);
    await box(page).fill("");
    await expect(page).toHaveURL(/\/search\/$/);
    await expect(page.getByTestId("search-group")).toHaveCount(0);
    expect(await page.evaluate(() => history.length)).toBe(before);
  });

  test("Show all reveals the rest of a group, until the query changes", async ({ page }) => {
    test.skip(!broad, "no query fills a group past 20");
    const { q, group: g } = broad!;
    await open(page, q);
    const list = results(page, g!.kind);
    await expect(list).toHaveCount(20);
    const button = group(page, g!.kind).getByRole("button", { name: `Show all ${g!.items.length}` });
    await button.click();
    await expect(list).toHaveCount(g!.items.length);
    await expect(button).toHaveCount(0);
    // Focus moves to the first result the button revealed.
    await expect(list.nth(20)).toBeFocused();
    await box(page).fill(q.slice(0, -1));
    await box(page).fill(q);
    await expect(list).toHaveCount(20);
  });

  test("orders name matches before summary matches within a group", async ({ page }) => {
    await open(page, "fairness");
    for (const g of search("fairness").groups) {
      const hrefs = await results(page, g.kind).evaluateAll((els) => els.map((el) => el.getAttribute("href")));
      expect(hrefs, g.kind).toEqual(g.items.slice(0, 20).map((e) => e.href));
    }
  });

  test("is accessible and does not scroll sideways", async ({ page }) => {
    await open(page, "fairness");
    await expectAccessible(page);
    await expectNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await expectNoHorizontalOverflow(page);
    await open(page);
    await expectAccessible(page);
  });
});
