import { readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import type { Crosswalk } from "../lib/types";

/** The dataset the site under test was built from. Tests discover ids and counts from it. */
export const crosswalk = JSON.parse(readFileSync(join(process.cwd(), "dist", "crosswalk.json"), "utf8")) as Crosswalk;

export const lensFrameworks = crosswalk.frameworks.filter((f) => f.fsi_lens);

/** A framework that has requirements and mappings, where one exists. */
export const sampleFramework =
  crosswalk.frameworks.find((f) => f.requirement_count > 0 && f.mapping_count > 0) ?? crosswalk.frameworks[0];

/** A control that has at least one mapping, where one exists. */
export const sampleControl =
  crosswalk.controls.find((c) => crosswalk.mappings.some((m) => m.control_id === c.id)) ?? crosswalk.controls[0];

export const allRisks = crosswalk.risk_taxonomies.flatMap((t) => t.risks);

/** Two different frameworks for the gap analysis, preferring ones that have mappings. */
export function gapPair() {
  const withMappings = crosswalk.frameworks.filter((f) => f.mapping_count > 0);
  const pool = withMappings.length >= 2 ? withMappings : crosswalk.frameworks;
  return { baseline: pool[0], target: pool[1] };
}

/** Waits until React has hydrated the page, so that clicks and typing are not lost. */
export async function hydrated(page: Page, options: { query?: boolean } = {}) {
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
  if (options.query) await page.locator("html[data-query-ready]").waitFor({ state: "attached" });
  // Layout measurements depend on the self-hosted font, so wait for it.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** axe-core scan against WCAG 2.1 A and AA, in the light and the dark colour scheme. */
export async function expectAccessible(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const summary = results.violations.map(
      (v) =>
        `[${colorScheme}] ${v.id}: ${v.help} (${v.nodes.length})\n${v.nodes
          .slice(0, 5)
          .map((n) => `   ${n.target.join(" ")} :: ${n.failureSummary?.replace(/\s+/g, " ")}`)
          .join("\n")}`,
    );
    expect(summary, summary.join("\n")).toEqual([]);
  }
  await page.emulateMedia({ colorScheme: "light" });
}

/** The page itself must not scroll sideways. Wide tables scroll inside their own container. */
export async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `page is ${scrollWidth}px wide in a ${clientWidth}px viewport`).toBeLessThanOrEqual(clientWidth + 1);
}

/** Checks shared by every page: one h1, a title, landmarks, the skip link, and layout. */
export async function expectPageBasics(page: Page) {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect((await page.title()).length).toBeGreaterThan(5);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{20,}/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("Not legal advice");
  await expect(page.locator('a[href="#main"]')).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
}
