import { expect, test, type Page } from "@playwright/test";
import { crosswalk, expectAccessible, expectPageBasics, hydrated, lensFrameworks, sampleControl, sampleFramework } from "./helpers";

// The "How to use" guide and the help panel on every tool page. Data-agnostic: links are read from the
// built page, and expectations come from dist/crosswalk.json.

/** Every tool page, with the section of the guide its help panel should point to. */
const TOOL_PAGES = [
  { path: "/matrix/", section: "read-matrix" },
  { path: "/gap/", section: "read-gap" },
  { path: `/controls/${sampleControl.id}/`, section: "read-controls" },
  { path: "/risks/", section: "read-risks" },
];

/** Glossary entries the guide must always carry. */
const REQUIRED_TERMS = [
  "crosswalk",
  "canonical-control",
  "requirement",
  "mapping",
  "relationship",
  "confidence",
  "origin",
  "verification",
  "coverage",
  "weighted-coverage",
  "lifecycle-stage",
  "risk-tier",
  ...(lensFrameworks.length > 0 ? ["fsi-lens"] : []),
];

async function ids(page: Page): Promise<Set<string>> {
  return new Set(await page.locator("[id]").evaluateAll((els) => els.map((el) => el.id)));
}

test.describe("guide", () => {
  test("has the orientation, the tasks, the reading notes, and the glossary", async ({ page }) => {
    await page.goto("/guide/");
    await hydrated(page);
    await expectPageBasics(page);
    await expect(page.locator("h1")).toHaveText("Guide");

    // The in-page navigation lists every section, and every entry has a target.
    const nav = page.getByRole("navigation", { name: "On this page" });
    const hrefs = await nav.locator("a").evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
    // One entry per section; the reading notes for the tools are one section of collapsed blocks.
    expect(hrefs.length).toBeGreaterThanOrEqual(5);
    const present = await ids(page);
    for (const href of hrefs) expect(present, `missing section ${href}`).toContain(href.slice(1));

    // Every in-page link on the guide resolves.
    const inPage = await page.locator('main a[href^="#"]').evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
    for (const href of new Set(inPage)) expect(present, `broken in-page link ${href}`).toContain(href.slice(1));

    for (const term of REQUIRED_TERMS) await expect(page.locator(`#term-${term}`)).toHaveCount(1);
    await expect(page.getByTestId("guide-example-mapping")).toBeVisible();
    expect(await page.getByTestId("guide-task").count()).toBeGreaterThanOrEqual(6);
    // Each task shows its question and button; its steps sit behind "Show steps".
    const firstTask = page.getByTestId("guide-task").first();
    await expect(firstTask.getByTestId("guide-deep-link").first()).toBeVisible();
    await expect(firstTask.locator("ol > li").first()).toBeHidden();
    await firstTask.getByTestId("guide-task-steps").locator("summary").click();
    await expect(firstTask.locator("ol > li").first()).toBeVisible();
    // The reading notes for each tool are collapsed, with their ids kept for the help panels.
    for (const id of ["read-matrix", "read-gap", "read-frameworks", "read-controls", "read-risks"]) {
      await expect(page.locator(`details#${id}`)).toHaveCount(1);
    }
    await expectAccessible(page);
  });

  test("the in-page navigation moves to a section", async ({ page }) => {
    await page.goto("/guide/");
    await hydrated(page);
    await page.getByRole("navigation", { name: "On this page" }).locator('a[href="#glossary"]').click();
    await expect(page).toHaveURL(/#glossary$/);
    await expect(page.locator("#glossary")).toBeInViewport();
  });

  test("every link into the tools resolves and lands on a working state", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/guide/");
    await hydrated(page);
    const links = await page
      .locator('main a[href^="/"]')
      .evaluateAll((els) => [...new Set(els.map((el) => el.getAttribute("href") ?? ""))]);
    // Every task offers at least one link into a tool.
    expect(await page.getByTestId("guide-deep-link").count()).toBeGreaterThanOrEqual(await page.getByTestId("guide-task").count());
    expect(links.length).toBeGreaterThan(10);

    for (const href of links) {
      const url = new URL(href, "http://localhost");
      // Leave the page first, so that a link to another anchor on the same page is a real load.
      await page.goto("about:blank");
      const response = await page.goto(href);
      expect(response?.status(), href).toBe(200);
      await expect(page.locator("h1"), href).toHaveCount(1);
      const p = url.searchParams;
      if (p.size > 0) await hydrated(page, { query: true });
      if (url.hash) await expect(page.locator(url.hash), `${href} has no target`).toHaveCount(1);

      if (url.pathname === "/gap/" && p.get("baseline") && p.get("target")) {
        await expect(page.getByTestId("baseline-select"), href).toHaveValue(p.get("baseline")!);
        await expect(page.getByTestId("target-select"), href).toHaveValue(p.get("target")!);
        await expect(page.getByTestId("gap-summary"), href).toBeVisible();
      }
      if (p.get("lens") === "fsi") {
        await expect(page.getByTestId("fsi-lens-toggle"), href).toHaveAttribute("aria-pressed", "true");
      }
      if (url.pathname === "/matrix/" && p.get("domain")) {
        const expected = crosswalk.controls.filter((c) => c.domain === p.get("domain")).length;
        await expect(page.getByTestId("matrix-count"), href).toContainText(`Showing ${expected} control`);
      }
      if (url.pathname === "/risks/" && p.get("top") === "1") {
        const top = crosswalk.risk_taxonomies.flatMap((t) => t.risks).filter((r) => r.abs_top_risk).length;
        await expect(page.getByTestId("risk"), href).toHaveCount(top);
        await expect(page.locator('[data-testid="risk"][data-top="false"]'), href).toHaveCount(0);
      }
      if (p.get("stage")) {
        await expect(page.getByTestId("stage-filter").locator(`button[data-stage="${p.get("stage")}"]`), href).toHaveAttribute(
          "aria-pressed",
          "true",
        );
      }
    }
  });
});

test.describe("help on tool pages", () => {
  test("every tool page has a collapsed help panel that links to the guide", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/guide/");
    const guideIds = await ids(page);

    for (const { path, section } of TOOL_PAGES) {
      await page.goto(path);
      await hydrated(page);
      const help = page.getByTestId("page-help");
      await expect(help, path).toHaveCount(1);
      await expect(help, path).not.toHaveAttribute("open", "");
      await expect(page.getByTestId("page-help-body"), path).toBeHidden();

      await help.locator("summary").click();
      await expect(help, path).toHaveAttribute("open", "");
      await expect(page.getByTestId("page-help-body"), path).toBeVisible();
      const link = page.getByTestId("page-help-guide-link");
      await expect(link, path).toHaveAttribute("href", `/guide/#${section}`);
      expect(guideIds, `${path} points to a missing guide section`).toContain(section);
      await expectPageBasics(page);
      await expectAccessible(page);
    }
  });

  test("the help link opens the guide at the right section", async ({ page }) => {
    await page.goto("/matrix/");
    await hydrated(page);
    await page.getByTestId("page-help").locator("summary").click();
    await page.getByTestId("page-help-guide-link").click();
    await expect(page).toHaveURL(/\/guide\/#read-matrix$/);
    await expect(page.locator("#read-matrix")).toBeInViewport();
  });

  test("on a narrow phone the header stays one row and the sticky navigation sits right under it", async ({ page }) => {
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/guide/");
      await hydrated(page);
      const header = page.locator("body > header");
      const headerBox = await header.boundingBox();
      // One row: the logo, the name, and the Menu button, with the closed navigation taking no space.
      expect(headerBox!.height, `header height at ${width}px`).toBeLessThanOrEqual(58);
      await page.evaluate(() => window.scrollTo(0, 2000));
      const nav = page.getByRole("navigation", { name: "On this page" });
      const navBox = await nav.boundingBox();
      // The sticky row must not be hidden under the sticky header.
      expect(navBox!.y, `sticky navigation at ${width}px`).toBeGreaterThanOrEqual(headerBox!.height - 1);
      await expect(nav.locator("a").first()).toBeVisible();
    }
  });

  test("the gap analysis offers examples while nothing is chosen", async ({ page }) => {
    await page.goto("/gap/");
    await hydrated(page, { query: true });
    const examples = page.getByTestId("gap-example");
    test.skip((await examples.count()) === 0, "no example pair is in this dataset");
    await examples.first().click();
    await expect(page).toHaveURL(/baseline=[^&]+&target=/);
    await expect(page.getByTestId("gap-summary")).toBeVisible();
    await expect(page.getByTestId("gap-examples")).toHaveCount(0);
    if ((await page.getByTestId("gap-result").count()) > 0) await expect(page.getByTestId("gap-result-legend")).toBeVisible();
  });
});
