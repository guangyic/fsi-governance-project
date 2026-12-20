import { expect, test, type Page } from "@playwright/test";
import { DISCLAIMER, SITE_NAME, SITE_SHORT_NAME } from "../lib/site";
import { crosswalk, expectAccessible, expectPageBasics, hydrated, sampleControl, sampleFramework } from "./helpers";

// The shared shell and primitives of the restructure: navigation, tab strips, footer, HashOpener,
// ExpandAll, and FilterDrawer. The primitives are exercised on /dev/primitives/, a test page.

const NAV = ["Compare", "Frameworks", "Controls", "Guide", "About"];

/** Which navigation item is current on each page; null for none. */
const ACTIVE: [string, string | null][] = [
  ["/", null],
  ["/matrix/", "Compare"],
  ["/gap/", "Compare"],
  ["/frameworks/", "Frameworks"],
  [`/frameworks/${sampleFramework.id}/`, "Frameworks"],
  ["/controls/", "Controls"],
  [`/controls/${sampleControl.id}/`, "Controls"],
  ["/risks/", "Controls"],
  ["/guide/", "Guide"],
  ["/about/", "About"],
  ["/methodology/", null],
  ["/downloads/", null],
];

const PAGES = ACTIVE.map(([path]) => path);

async function currentNavItem(page: Page) {
  const current = page.getByRole("navigation", { name: "Primary" }).locator('a[aria-current="page"]');
  const n = await current.count();
  if (n === 0) return null;
  expect(n).toBe(1);
  return (await current.textContent())?.trim() ?? "";
}

test.describe("primary navigation", () => {
  test("has five items in order and marks the right one as current", async ({ page }) => {
    for (const [path, expected] of ACTIVE) {
      await page.goto(path);
      // Read the links even while the phone menu is closed.
      const links = page.getByRole("navigation", { name: "Primary" }).locator("a");
      expect(await links.evaluateAll((els) => els.map((el) => el.textContent?.trim())), path).toEqual(NAV);
      expect(await currentNavItem(page), path).toBe(expected);
    }
  });

  test("the header is one row with the site name visible at every width", async ({ page }) => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/matrix/");
      await hydrated(page);
      const header = page.locator("body > header");
      const box = (await header.boundingBox())!;
      expect(box.height, `header height at ${width}px`).toBeLessThanOrEqual(66);
      const name = header.getByText(SITE_SHORT_NAME, { exact: true });
      await expect(name, `name at ${width}px`).toBeVisible();
      const nameBox = (await name.boundingBox())!;
      // One line of text, wholly inside the viewport.
      expect(nameBox.height, `name wraps at ${width}px`).toBeLessThan(30);
      expect(nameBox.x + nameBox.width, `name clipped at ${width}px`).toBeLessThanOrEqual(width);
      const nav = page.getByRole("navigation", { name: "Primary" });
      if (width >= 768) {
        // All five items sit on the header row.
        for (const label of NAV) {
          const item = (await nav.getByRole("link", { name: label, exact: true }).boundingBox())!;
          expect(item.y + item.height, `${label} at ${width}px`).toBeLessThanOrEqual(box.y + box.height + 1);
        }
        await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
      } else {
        await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
      }
    }
  });
});

test.describe("section tab strips", () => {
  const STRIPS = [
    { path: "/matrix/", h1: "Compare frameworks", tabs: ["All frameworks", "One against another"], current: "All frameworks", label: "Compare pages" },
    { path: "/gap/", h1: "Compare two frameworks", tabs: ["All frameworks", "One against another"], current: "One against another", label: "Compare pages" },
    { path: "/controls/", h1: "Control library", tabs: ["By domain", "By AI risk"], current: "By domain", label: "Controls pages" },
    { path: "/risks/", h1: "AI risks", tabs: ["By domain", "By AI risk"], current: "By AI risk", label: "Controls pages" },
  ];
  for (const s of STRIPS) {
    test(`${s.path} shows its tab strip and its h1`, async ({ page }) => {
      await page.goto(s.path);
      await expect(page.locator("h1")).toHaveText(s.h1);
      const strip = page.getByRole("navigation", { name: s.label });
      await expect(strip).toBeVisible();
      expect(await strip.getByRole("link").allInnerTexts()).toEqual(s.tabs);
      await expect(strip.locator('[aria-current="page"]')).toHaveCount(1);
      await expect(strip.locator('[aria-current="page"]')).toHaveText(s.current);
      // The strip sits above the h1, in the first screen.
      const stripBox = (await strip.boundingBox())!;
      expect(stripBox.y).toBeLessThan((await page.locator("h1").boundingBox())!.y);
      await expect(strip).toBeInViewport();
    });
  }

  test("a tab moves to the other page of the section", async ({ page }) => {
    await page.goto("/matrix/");
    await hydrated(page);
    await page.getByRole("navigation", { name: "Compare pages" }).getByRole("link", { name: "One against another" }).click();
    await expect(page).toHaveURL(/\/gap\/$/);
    await expect(page.locator("h1")).toHaveText("Compare two frameworks");
    expect(await currentNavItem(page)).toBe("Compare");
  });
});

test.describe("footer", () => {
  test("carries the disclaimer, the link groups, the data date, and the credit", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByTestId("footer-disclaimer")).toHaveText(`Not legal advice. ${DISCLAIMER}`);
    const group = (name: string) => footer.locator("div", { has: page.getByRole("heading", { level: 2, name, exact: true }) }).last();
    expect(await group("Explore").getByRole("link").allInnerTexts()).toEqual(["Compare", "Frameworks", "Controls"]);
    expect(await group("Learn").getByRole("link").allInnerTexts()).toEqual(["Guide", "Methodology", "Known limitations", "About"]);
    await expect(group("Learn").getByRole("link", { name: "Known limitations" })).toHaveAttribute("href", "/methodology/#limitations");
    const data = await group("Data").getByRole("link").allInnerTexts();
    expect(data.map((t) => t.replace(/\s*↗.*$/s, "").trim())).toEqual(["Download the data", "Source repository", "Report an error"]);
    await expect(footer.getByTestId("data-as-of")).toContainText("Data as of");
    await expect(footer.getByTestId("data-as-of")).toContainText(`Schema version ${crosswalk.schema_version}`);
    await expect(footer).toContainText(`${SITE_NAME}. Created and maintained by Guang Yi Chua`);
    await expect(footer).not.toContainText("with AI assistance");
  });
});

test.describe("copy", () => {
  test("no page's visible text says FSI", async ({ page }) => {
    test.setTimeout(120_000);
    for (const path of PAGES) {
      await page.goto(path);
      await page.locator("main details").evaluateAll((els) => els.forEach((el) => el.setAttribute("open", "")));
      const text = await page.locator("body").innerText();
      expect(text, path).not.toMatch(/\bFSI\b/);
      expect(await page.title(), path).not.toMatch(/\bFSI\b/);
    }
  });
});

test.describe("primitives", () => {
  const first = crosswalk.controls[0];

  test("HashOpener opens the collapsed sections around a link target on load", async ({ page }) => {
    await page.goto(`/dev/primitives/#nested-body-${first.id}`);
    await hydrated(page);
    const section = page.locator("#demo-section-one");
    const row = page.locator(`#nested-${first.id}`);
    await expect(section).toHaveAttribute("open", "");
    await expect(row).toHaveAttribute("open", "");
    await expect(page.locator(`#nested-body-${first.id}`)).toBeVisible();
    await expect(page.locator(`#nested-body-${first.id}`)).toBeInViewport();
    await expect(page.locator(`#nested-body-${first.id}`)).toBeFocused();
  });

  test("HashOpener opens a target that is itself collapsed, on a hash change", async ({ page }) => {
    await page.goto("/dev/primitives/");
    await hydrated(page);
    const section = page.locator("#demo-section-two");
    await expect(section).not.toHaveAttribute("open", "");
    await page.evaluate(() => {
      window.location.hash = "demo-section-two";
    });
    await expect(section).toHaveAttribute("open", "");
    // Focus moves to the summary, which a keyboard user can operate.
    await expect(section.locator("summary")).toBeFocused();
    // An in-page link to a row inside a closed section opens both.
    await expect(page.locator("#demo-section-one")).not.toHaveAttribute("open", "");
    await page.evaluate((id) => {
      const a = document.createElement("a");
      a.href = `#nested-${id}`;
      a.textContent = "jump";
      document.querySelector("main")!.prepend(a);
      a.click();
    }, first.id);
    await expect(page.locator("#demo-section-one")).toHaveAttribute("open", "");
    await expect(page.locator(`#nested-${first.id}`)).toHaveAttribute("open", "");
  });

  test("ExpandAll opens and closes every row and follows single toggles", async ({ page }) => {
    await page.goto("/dev/primitives/");
    await hydrated(page, { query: true });
    const rows = page.locator("#demo-rows details");
    const n = await rows.count();
    expect(n).toBeGreaterThan(1);
    const button = page.getByTestId("expand-all");
    await expect(button).toHaveText("Expand all");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toHaveAttribute("aria-controls", "demo-rows");

    await button.click();
    await expect(page.locator("#demo-rows details[open]")).toHaveCount(n);
    await expect(button).toHaveText("Collapse all");
    await expect(button).toHaveAttribute("aria-expanded", "true");

    // Closing one row by hand turns the button back to "Expand all".
    await rows.first().locator("> summary").click();
    await expect(page.locator("#demo-rows details[open]")).toHaveCount(n - 1);
    await expect(button).toHaveText("Expand all");
    await button.click();
    await expect(page.locator("#demo-rows details[open]")).toHaveCount(n);
    await button.click();
    await expect(page.locator("#demo-rows details[open]")).toHaveCount(0);

    // It does not touch details outside its container.
    await page.getByTestId("demo-sections-expand").click();
    await expect(page.locator("#demo-sections details[open]")).toHaveCount(await page.locator("#demo-sections details").count());
    await expect(page.locator("#demo-rows details[open]")).toHaveCount(0);
  });

  test("FilterDrawer shows the count and removable chips, including for filters set in the address", async ({ page }) => {
    const stages = crosswalk.lifecycle_stages;
    test.skip(stages.length < 2, "needs two lifecycle stages");
    const [a, b] = stages;
    const toggle = page.getByTestId("filter-drawer-toggle");
    const chips = page.getByTestId("filter-chip");
    const panel = page.getByTestId("filter-drawer-panel");

    await page.goto("/dev/primitives/");
    await hydrated(page, { query: true });
    await expect(toggle).toHaveText("Filters");
    await expect(chips).toHaveCount(0);
    await expect(panel).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    // Set from the address: the count and chip show while the panel stays closed.
    await page.goto(`/dev/primitives/?stage=${a.id}`);
    await hydrated(page, { query: true });
    await expect(toggle).toHaveText("Filters (1)");
    await expect(chips).toHaveCount(1);
    await expect(chips.first()).toHaveAccessibleName(`Remove filter: Stage ${a.number}: ${a.name}`);
    await expect(panel).toBeHidden();

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(panel).toBeVisible();
    await panel.locator(`button[data-stage="${b.id}"]`).click();
    await expect(toggle).toHaveText("Filters (2)");
    await expect(chips).toHaveCount(2);
    await expectAccessible(page);

    // Removing a chip clears that filter, updates the address, and keeps focus on the Filters button.
    await chips.first().click();
    await expect(toggle).toHaveText("Filters (1)");
    await expect(page).toHaveURL(new RegExp(`[?&]stage=${b.id}$`));
    await expect(toggle).toBeFocused();
    await chips.first().click();
    await expect(toggle).toHaveText("Filters");
    await expect(chips).toHaveCount(0);
    await expect(page.getByTestId("demo-count")).toContainText(`Showing 8 of 8`);
  });

  test("the primitives page is accessible with everything open", async ({ page }) => {
    await page.goto("/dev/primitives/");
    await hydrated(page, { query: true });
    await expectPageBasics(page);
    await page.getByTestId("filter-drawer-toggle").click();
    await page.locator("main details").evaluateAll((els) => els.forEach((el) => el.setAttribute("open", "")));
    await expectAccessible(page);
  });
});
