import { expect, test } from "@playwright/test";
import { AUTHOR_LINKEDIN_URL, AUTHOR_NAME, AUTHOR_URL, ISSUES_URL } from "../lib/site";
import { crosswalk, expectAccessible, expectPageBasics, hydrated } from "./helpers";

test.describe("home page context", () => {
  test("explains what this is, who it is for, and offers three tasks in the first screen", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expectPageBasics(page);
    const hero = page.getByTestId("home-hero");
    await expect(hero).toContainText(`maps the requirements of ${crosswalk.frameworks.length} AI governance frameworks`);
    await expect(hero).toContainText("risk, compliance, and data teams in financial institutions");

    const tasks = page.getByTestId("home-task");
    await expect(tasks).toHaveCount(3);
    expect(await tasks.allInnerTexts()).toEqual([
      "Compare all frameworks",
      "See what one framework adds to another",
      "Look up a control",
    ]);
    expect(await tasks.evaluateAll((els) => els.map((el) => el.getAttribute("href")))).toEqual(["/matrix/", "/gap/", "/controls/"]);
    for (const task of await tasks.all()) await expect(task).toBeInViewport();
    await expect(hero.getByRole("link", { name: "Download the data" })).toHaveAttribute("href", "/downloads/");

    // At most 90 words of prose above the diagram (spec section 4, Home).
    const words = (await hero.innerText()).split(/\s+/).filter(Boolean).length;
    expect(words, `${words} words above the diagram`).toBeLessThanOrEqual(90);
    const diagram = page.getByTestId("home-diagram");
    const heroBox = await hero.boundingBox();
    const diagramBox = await diagram.boundingBox();
    expect(diagramBox!.y).toBeGreaterThanOrEqual(heroBox!.y + heroBox!.height);

    // The h1 is at most 2 lines at 1440px.
    const h1 = page.locator("h1");
    const lineHeight = await h1.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
    expect((await h1.boundingBox())!.height).toBeLessThanOrEqual(lineHeight * 2 + 2);

    // The whole page is about 2 screens.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(height / 900, `home is ${(height / 900).toFixed(1)} screens`).toBeLessThanOrEqual(2.2);

    // One trust line with the accurate AI wording, linking to the known limitations.
    const trust = page.getByTestId("home-trust");
    await expect(trust).toContainText("AI agents drafted, reviewed, and adjudicated these mappings. No human has yet checked each one.");
    await expect(trust.getByRole("link")).toHaveAttribute("href", "/methodology/#limitations");
    await expect(page.locator("main")).not.toContainText("with AI assistance");
    await expectAccessible(page);
  });

  test("says who made it in the first screen", async ({ page }) => {
    await page.goto("/");
    const byline = page.getByTestId("home-byline");
    await expect(byline).toContainText(AUTHOR_NAME);
    await expect(byline).toBeInViewport();
    await expect(byline.getByRole("link", { name: AUTHOR_NAME })).toHaveAttribute("href", "/about/#author");
  });

  test("the byline leads to the author on the About page", async ({ page }) => {
    await page.goto("/");
    await hydrated(page);
    await page.getByTestId("home-byline").getByRole("link", { name: AUTHOR_NAME }).click();
    await expect(page).toHaveURL(/\/about\/#author$/);
    await expect(page.locator("h1")).toHaveText("About");
    await expect(page.locator("#author")).toBeInViewport();
  });
});

test.describe("about page", () => {
  test("covers the project and the author", async ({ page }) => {
    await page.goto("/about/");
    await hydrated(page);
    await expectPageBasics(page);
    await expect(page.locator("h1")).toHaveText("About");
    await expect(page.getByRole("heading", { level: 2, name: "About the author" })).toBeVisible();
    for (const id of ["author", "why", "scope", "how-made", "licence", "contribute"]) {
      await expect(page.locator(`h2#${id}`)).toBeVisible();
    }

    await expect(page.locator('main a[href="/frameworks/"]')).toHaveCount(1);
    await expect(page.getByTestId("about-credit-link")).toHaveAttribute("href", "/downloads/#licence");
    await expect(page.locator('main a[href="/methodology/"]').first()).toBeVisible();
    await expect(page.getByTestId("report-issue-link")).toHaveAttribute("href", `${ISSUES_URL}/new`);
    await expect(page.locator("section:has(> h2#contribute)")).toContainText("requirement ID and the control ID");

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
    await expect(nav.getByRole("link", { name: "Guide" })).toHaveAttribute("href", "/guide/");
    // Five items, in this order.
    const labels = await nav.getByRole("link").allInnerTexts();
    expect(labels).toEqual(["Compare", "Frameworks", "Controls", "Guide", "About"]);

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
