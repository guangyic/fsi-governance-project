import { expect, test, type Page } from "@playwright/test";
import { CSV_FILES, JSON_KEYS } from "../components/reference/dictionary";
import { crosswalk, expectAccessible, expectNoHorizontalOverflow, expectPageBasics, hydrated } from "./helpers";

// The four reading pages after the restructure: /guide/, /about/, /methodology/, and /downloads/.
// Word budgets, deep links into collapsed sections, section order, corrected statements, and the
// prose rules a test can check mechanically. Figures come from dist/crosswalk.json, never from the test.

const PAGES = [
  { path: "/guide/", h1: "Guide", budget: 1100 },
  { path: "/about/", h1: "About", budget: 700 },
  { path: "/methodology/", h1: "Methodology", budget: 1400 },
  { path: "/downloads/", h1: "Data", budget: 750 },
] as const;

/** Anchors that other pages link to. Each must exist and be visible, with any collapsed section around it open. */
const ANCHORS = [
  ...[
    "limitations",
    "coverage",
    "gap-analysis",
    "relationships",
    "confidence",
    "origin",
    "verification",
    "review",
    "lifecycle",
    "risk-taxonomy",
    "adjudication",
    "how",
    "copyright",
    "disclaimer",
    "report",
    "mapping-rules",
    "drafting",
    "design-decisions",
    "scope",
    "open-questions",
    "control-gaps",
    "not-yet-checked",
    "sources-to-recheck",
    "rule-m1",
  ].map((id) => `/methodology/#${id}`),
  ...["glossary", "labels", "read-matrix", "read-gap", "read-frameworks", "read-controls", "read-risks", "term-coverage", "term-relationship", "term-fsi-lens"].map(
    (id) => `/guide/#${id}`,
  ),
  "/about/#author",
  "/about/#contribute",
  ...["keys", "dictionary", "bigquery", "sheets", "schema", "changes", "licence"].map((id) => `/downloads/#${id}`),
];

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

async function closeAll(page: Page) {
  await page.locator("main details").evaluateAll((els) => els.forEach((el) => el.removeAttribute("open")));
}

async function openAll(page: Page) {
  await page.locator("main details").evaluateAll((els) => els.forEach((el) => el.setAttribute("open", "")));
}

/** Text of the element that follows the first match of `abbr` must be preceded by its expansion. */
function spelledOutFirst(text: string, abbr: string, expansion: string) {
  const m = new RegExp(`\\b${abbr}\\b`).exec(text);
  expect(m, `${abbr} appears`).not.toBeNull();
  const before = text.slice(0, m!.index);
  expect(before.endsWith(`${expansion} (`), `first ${abbr} is spelled out as "${expansion} (${abbr})"`).toBe(true);
}

test.describe("reading pages", () => {
  for (const p of PAGES) {
    test(`${p.path} has its h1 and stays within its visible word budget`, async ({ page }) => {
      await page.goto(p.path);
      await hydrated(page);
      await expectPageBasics(page);
      await expect(page.locator("h1")).toHaveText(p.h1);
      await closeAll(page);
      const n = words(await page.locator("main").innerText());
      expect(n, `${p.path} shows ${n} words with every section closed`).toBeLessThanOrEqual(p.budget);
    });
  }

  for (const href of ANCHORS) {
    test(`${href} opens its target`, async ({ page }) => {
      await page.goto(href);
      await hydrated(page);
      const id = href.split("#")[1];
      const target = page.locator(`[id="${id}"]`);
      await expect(target).toHaveCount(1);
      await expect(target).toBeVisible();
      // Every collapsed section around the target, and the target itself if it is one, is open.
      await expect
        .poll(() =>
          target.evaluate((el) => {
            const closed: string[] = [];
            for (let d: Element | null = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) {
              if (!(d as HTMLDetailsElement).open) closed.push(d.id || d.tagName);
            }
            return closed;
          }),
        )
        .toEqual([]);
      await expect(target).toBeInViewport();
    });
  }

  test("methodology puts the known limitations second and keeps detail collapsed", async ({ page }) => {
    await page.goto("/methodology/");
    const rail = await page
      .getByRole("navigation", { name: "On this page" })
      .locator("a")
      .evaluateAll((els) => els.map((el) => (el.getAttribute("href") ?? "").slice(1)));
    expect(rail).toEqual(["in-short", "limitations", "disclaimer", "how", "coverage", "gap-analysis", "label-definitions", "process", "report"]);
    const h2 = await page.locator("main section > h2[id]").evaluateAll((els) => els.map((el) => el.id));
    expect(h2.slice(0, 3)).toEqual(["in-short", "limitations", "disclaimer"]);
    for (const id of ["relationships", "confidence", "origin", "verification", "review", "mapping-rules", "adjudication", "copyright"]) {
      await expect(page.locator(`details#${id}`), id).not.toHaveAttribute("open", "");
    }
    // Label definitions follow one order everywhere: relationship type, confidence, origin, verification, review.
    const labels = await page.locator("section:has(> h2#label-definitions) details[id]").evaluateAll((els) => els.map((el) => el.id));
    expect(labels).toEqual(["relationships", "confidence", "origin", "verification", "review"]);
  });

  test("the guide lists the labels in the same order", async ({ page }) => {
    await page.goto("/guide/");
    const rows = await page.getByTestId("labels-table").locator("tbody th").allInnerTexts();
    expect(rows).toEqual(["Relationship type", "Confidence", "Origin", "Verification", "Review"]);
  });

  test("about puts the author second, after the two-sentence summary", async ({ page }) => {
    await page.goto("/about/");
    await expect(page.getByTestId("about-summary")).toContainText(`${crosswalk.frameworks.length} AI governance frameworks`);
    const h2 = await page.locator("main h2[id]").evaluateAll((els) => els.map((el) => el.id));
    expect(h2).toEqual(["author", "why", "scope", "how-made", "licence", "contribute"]);
    const author = await page.getByTestId("about-author").innerText();
    // Third person and facts only: no first person, no employer, title, or contact details.
    expect(author).not.toMatch(/\b(I|my|me|he|she|his|her)\b/);
    expect(author).not.toMatch(/@|\+65|certif|exam\b/i);
  });

  test("states the corrected facts", async ({ page }) => {
    const total = crosswalk.requirements.length;
    const unmapped = crosswalk.unmapped.length;
    const fmt = (x: number) => x.toLocaleString("en-GB");
    await page.goto("/methodology/");
    await openAll(page);
    const main = page.locator("main");
    await expect(page.getByTestId("unmapped-count")).toContainText(
      `${fmt(total - unmapped)} of ${fmt(total)} requirements map to at least one control. The other ${unmapped} requirement`,
    );
    await expect(main).not.toContainText(/every framework requirement is mapped/i);
    await expect(main).toContainText("The project recorded this judgement but did not make it.");
    await expect(main).not.toContainText("did not make the judgement, it recorded it");
    await expect(main).toContainText("No human has yet checked each decision.");
    await expect(page.getByTestId("report").getByRole("link")).toHaveAttribute("href", "/about/#contribute");

    for (const path of ["/guide/", "/about/", "/methodology/"]) {
      await page.goto(path);
      await expect(page.locator("main"), path).toContainText(/AI agents drafted, reviewed, and adjudicated the mappings/);
    }
  });

  test("spells out MAS, IMDA, HKMA, and ABS at first use", async ({ page }) => {
    await page.goto("/guide/");
    // The definitions, not the term names: "ABS top risk" is the name of the term that spells ABS out.
    const glossary = (await page.getByTestId("glossary").locator("dd").allInnerTexts()).join("\n");
    spelledOutFirst(glossary, "ABS", "Association of Banks in Singapore");
    spelledOutFirst(glossary, "MAS", "Monetary Authority of Singapore");

    await page.goto("/about/");
    const about = await page.locator("main").innerText();
    spelledOutFirst(about, "IMDA", "Infocomm Media Development Authority");
    spelledOutFirst(about, "MAS", "Monetary Authority of Singapore");
    spelledOutFirst(about, "HKMA", "Hong Kong Monetary Authority");
  });

  test("follow the prose rules with every section open", async ({ page }) => {
    for (const { path } of PAGES) {
      await page.goto(path);
      await openAll(page);
      const text = await page.locator("main").innerText();
      expect(text, path).not.toMatch(/\bFSI\b/);
      expect(text, path).not.toMatch(/\b(we|our|us)\b/i);
      expect(text, path).not.toContain("\u2014");
      expect(text, path).not.toMatch(/independent review/i);
      expect(text, path).not.toMatch(/AI assistance/i);
      expect(text, path).not.toMatch(/\ba EU\b/);
      expect(text, path).not.toContain("Data as of");
    }
    // The data dictionary, which the page renders, says "reviewer" too.
    for (const f of CSV_FILES) for (const c of f.columns) expect(f.docs[c].text).not.toMatch(/independent/i);
    expect(Object.values(JSON_KEYS).join(" ")).not.toMatch(/independent/i);
  });

  test("are accessible with every section closed and open, and do not scroll sideways at 320px", async ({ page }) => {
    test.setTimeout(120_000);
    for (const { path } of PAGES) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(path);
      await hydrated(page);
      await closeAll(page);
      await expectAccessible(page);
      await openAll(page);
      await expectAccessible(page);
      await page.setViewportSize({ width: 320, height: 700 });
      await expectNoHorizontalOverflow(page);
    }
  });
});

test.describe("reading tasks", () => {
  test("a data analyst finds the mappings file, its columns, and a starter query", async ({ page }) => {
    await page.goto("/downloads/");
    await hydrated(page);
    const file = page.getByTestId("download-link").filter({ hasText: "mappings.csv" }).first();
    await expect(file).toBeVisible();
    await expect(file).toHaveAttribute("href", "/data/mappings.csv");
    await page.getByRole("navigation", { name: "On this page" }).locator('a[href="#dictionary"]').click();
    const block = page.getByTestId("dictionary-mappings");
    await block.locator("summary").click();
    await expect(block.locator("tbody th").first()).toBeVisible();
    await page.getByRole("navigation", { name: "On this page" }).locator('a[href="#bigquery"]').click();
    await expect(page.getByTestId("sql-example")).toBeVisible();
    await expect(page.getByTestId("sql-example")).toContainText("SELECT");
  });

  test("a reader finds partial against narrower, and how coverage is computed", async ({ page }) => {
    await page.goto("/guide/");
    await page.getByRole("navigation", { name: "On this page" }).locator('a[href="#glossary"]').click();
    const term = page.locator("#term-relationship");
    await expect(term).toContainText("Narrower");
    await expect(term).toContainText("Partial");
    await page.locator("#term-coverage").getByRole("link", { name: "How coverage is computed" }).click();
    await expect(page).toHaveURL(/\/methodology\/#coverage$/);
    await expect(page.locator("#coverage")).toBeInViewport();
  });

  test("a sceptical reader finds whether a human checked the mappings, and the known limitations", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/methodology/");
    await expect(page.getByTestId("in-short")).toContainText("No human has yet checked each decision.");
    await expect(page.getByTestId("in-short")).toBeInViewport();
    await expect(page.locator("#limitations")).toBeVisible();
  });
});
