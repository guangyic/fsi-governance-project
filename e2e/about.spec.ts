import { expect, test } from "@playwright/test";
import { AUTHOR_LINKEDIN_URL, AUTHOR_NAME, AUTHOR_URL } from "../lib/site";
import { crosswalk, expectAccessible, expectPageBasics, hydrated } from "./helpers";

test.describe("home page context", () => {
  test("explains what this is, how to use it, and who made it", async ({ page }) => {
    await page.goto("/");
    await expectPageBasics(page);

    const what = page.getByTestId("home-what");
    await expect(what.getByRole("heading", { level: 2, name: "What this is" })).toBeVisible();
    for (const term of ["Crosswalk", "Requirement", "Canonical control", "Mapping", "Coverage"]) {
      await expect(what.locator("dt", { hasText: new RegExp(`^${term}$`) })).toBeVisible();
    }
    await expect(what).toContainText("Not legal advice");

    const how = page.getByTestId("home-how-to-use");
    await expect(how.getByRole("heading", { level: 2, name: "How to use it" })).toBeVisible();
    const steps = how.getByTestId("home-step");
    await expect(steps).toHaveCount(4);
    const stepLinks = await steps.locator("h3 a").evaluateAll((els) => els.map((el) => el.getAttribute("href")));
    expect(stepLinks).toEqual(["/matrix/", "/gap/", "/frameworks/", "/controls/"]);
    await expect(how.getByTestId("guide-link")).toHaveAttribute("href", "/guide/");

    const about = page.getByTestId("home-about");
    await expect(about.getByRole("heading", { level: 2, name: "About the author" })).toBeVisible();
    await expect(about).toContainText(AUTHOR_NAME);
    await expect(about).toContainText("no employer or client information");
    await expect(about.locator(`a[href="${AUTHOR_URL}"]`)).toHaveCount(1);
    await expect(about.locator(`a[href="${AUTHOR_LINKEDIN_URL}"]`)).toHaveCount(1);

    await expectAccessible(page);
  });

  test("says who made it in the first screen", async ({ page }) => {
    await page.goto("/");
    const byline = page.getByTestId("home-byline");
    await expect(byline).toContainText(AUTHOR_NAME);
    await expect(byline).toBeInViewport();
    await expect(byline.getByRole("link", { name: AUTHOR_NAME })).toHaveAttribute("href", "/about/#author");
  });

  test("the in-page links and the About link work", async ({ page }) => {
    await page.goto("/");
    await hydrated(page);
    await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "How to use" }).click();
    await expect(page).toHaveURL(/#how-to-use$/);
    await expect(page.locator("#how-to-use")).toBeInViewport();

    await page.getByTestId("about-link").click();
    await expect(page).toHaveURL(/\/about\/$/);
    await expect(page.locator("h1")).toHaveText("About");
  });
});

test.describe("about page", () => {
  test("covers the project and the author", async ({ page }) => {
    await page.goto("/about/");
    await hydrated(page);
    await expectPageBasics(page);
    await expect(page.locator("h1")).toHaveText("About");
    await expect(page.getByRole("heading", { level: 2, name: "About the project" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "About the author" })).toBeVisible();
    for (const id of ["why", "scope", "how-made", "licence", "source", "contribute"]) {
      await expect(page.locator(`h3#${id}`)).toBeVisible();
    }

    await expect(page.getByTestId("about-frameworks").locator("tbody tr")).toHaveCount(crosswalk.frameworks.length);
    await expect(page.getByTestId("about-credit")).toContainText("CC BY 4.0");
    await expect(page.locator('main a[href="/methodology/"]').first()).toBeVisible();
    await expect(page.locator('main a[href$="/issues"]')).toHaveCount(1);

    const author = page.getByTestId("about-author");
    await expect(author).toContainText(AUTHOR_NAME);
    await expect(author).toContainText("Singapore");
    await expect(author.getByTestId("personal-project-note")).toContainText(
      "uses only public sources and contains no employer or client information",
    );
    await expect(author.locator(`a[href="${AUTHOR_URL}"]`)).toHaveCount(1);
    await expect(author.locator(`a[href="${AUTHOR_LINKEDIN_URL}"]`)).toHaveCount(1);

    const text = await page.locator("body").innerText();
    expect(text).not.toContain("\u2014");
    await expectAccessible(page);
  });

  test("is reachable from the navigation and the footer", async ({ page, isMobile }) => {
    await page.goto("/");
    await hydrated(page);
    const nav = page.getByRole("navigation", { name: "Primary" });
    if (isMobile) await page.getByRole("button", { name: "Menu" }).click();
    await expect(nav.getByRole("link", { name: "How to use" })).toHaveAttribute("href", "/guide/");
    // Tools come before the help and reference pages, with the matrix first.
    const labels = await nav.getByRole("link").allInnerTexts();
    expect(labels[0]).toBe("Matrix");
    expect(labels.indexOf("How to use")).toBeGreaterThan(labels.indexOf("Risks"));

    const footer = page.getByRole("contentinfo");
    await expect(footer.locator('a[href="/guide/"]')).toHaveCount(1);
    await expect(footer.locator('a[href="/about/"]')).toHaveCount(1);

    await nav.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about\/$/);
    await expect(page.getByRole("navigation", { name: "Primary" }).locator('[aria-current="page"]')).toHaveText("About");
  });
});

test.describe("not for indexing", () => {
  for (const path of ["/", "/about/", "/guide/", "/methodology/", "/downloads/", "/matrix/", "/gap/"]) {
    test(`${path} asks robots and AI agents not to index or use it`, async ({ page }) => {
      await page.goto(path);
      const robots = await page.locator('meta[name="robots"]').evaluateAll((els) => els.map((el) => el.getAttribute("content")).join(", "));
      for (const word of ["noindex", "nofollow", "noai"]) expect(robots).toContain(word);
    });
  }

  test("robots.txt disallows every agent", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.ok()).toBe(true);
    expect(await res.text()).toMatch(/User-agent: \*\s+Disallow: \/\s/);
  });
});
