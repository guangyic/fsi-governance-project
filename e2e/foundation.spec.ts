import { expect, test, type Page } from "@playwright/test";
import { DISCLAIMER, SITE_NAME, SITE_SHORT_NAME } from "../lib/site";
import { allRisks, crosswalk, hydrated, sampleControl, sampleFramework } from "./helpers";

// The shared shell and primitives of the restructure: navigation, tab strips, footer, HashOpener,
// ExpandAll, and FilterDrawer. The page specs exercise the primitives on real pages.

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
  ["/search/", null],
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

// A page built with withQuery shows its static copy first, then swaps in the live copy. The swap replaces
// every row with a new, closed element. On a slow device HashOpener opens the static row before the swap,
// so it has to open the row again afterwards. A slowed CPU makes that order of events reliable here.
test.describe("HashOpener on a slow device", () => {
  const risk = allRisks[Math.floor(allRisks.length / 2)];

  async function loadSlowly(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
    // Leave the page first, so the anchor is a fresh load.
    await page.goto("about:blank");
    await page.goto(`/risks/#risk-${risk.id}`);
    await hydrated(page, { query: true });
    await cdp.detach();
  }

  test("a deep link into AI risks still ends on an open, focused row", async ({ page }) => {
    test.skip(allRisks.length === 0, "no risks in this dataset");
    test.slow();
    const row = page.locator(`#risk-${risk.id}`);
    // Several loads: without the second reveal, about 4 loads in 5 end on a closed row at this speed.
    for (let load = 0; load < 5; load++) {
      await loadSlowly(page);
      await expect(row, `load ${load + 1}`).toHaveAttribute("open", "");
      await expect(row.locator("summary")).toBeFocused();
      await expect(row.locator("summary")).toBeInViewport();
      await expect(page.locator('[data-testid="risk"][open]')).toHaveCount(1);
    }
  });

  test("the reader can close the row straight away, and it stays closed", async ({ page }) => {
    test.skip(allRisks.length === 0, "no risks in this dataset");
    test.slow();
    await loadSlowly(page);
    const row = page.locator(`#risk-${risk.id}`);
    await expect(row).toHaveAttribute("open", "");
    await row.locator("summary").click();
    await expect(row).not.toHaveAttribute("open", "");
    // Longer than HashOpener's watch, so a late reopen would show.
    await page.waitForTimeout(2500);
    await expect(row).not.toHaveAttribute("open", "");
  });
});
