import { expect, test, type Page } from "@playwright/test";
import { allRisks, crosswalk, expectAccessible, expectPageBasics, hydrated } from "./helpers";

// The control library, the control pages, and the AI risks page after the restructure: compact rows,
// the "Covered by N of M frameworks" count and its two sort orders, the Filters drawer, framework rows
// that start open or closed, deep links into closed rows, and the page height targets.

const total = crosswalk.frameworks.length;

/** Frameworks that map to the control with any relationship other than "related" (Full or Partial). */
function covering(controlId: string): number {
  return new Set(
    crosswalk.mappings.filter((m) => m.control_id === controlId && m.relationship !== "related").map((m) => m.framework_id),
  ).size;
}

function frameworksFor(controlId: string): string[] {
  return crosswalk.frameworks
    .map((f) => f.id)
    .filter((id) => crosswalk.mappings.some((m) => m.control_id === controlId && m.framework_id === id));
}

/** Stable sort by covering count; ties keep library order. */
function expectedOrder(direction: "most-agreed" | "least-covered"): string[] {
  const sign = direction === "most-agreed" ? -1 : 1;
  return crosswalk.controls
    .map((c, i) => ({ id: c.id, i, n: covering(c.id) }))
    .sort((a, b) => sign * (a.n - b.n) || a.i - b.i)
    .map((c) => c.id);
}

async function rowIds(page: Page): Promise<string[]> {
  return page.locator('[data-testid="control"] a[data-control-id]').evaluateAll((els) => els.map((el) => el.getAttribute("data-control-id") ?? ""));
}

/** Controls with mappings from more than 4 frameworks (rows start closed) and from 1 to 4 (rows start open). */
const manyFrameworks = crosswalk.controls.find((c) => frameworksFor(c.id).length > 4);
const fewFrameworks = crosswalk.controls.find((c) => {
  const n = frameworksFor(c.id).length;
  return n > 0 && n <= 4;
});

test.describe("control library", () => {
  test("compact rows show the id, the title, and how many frameworks cover each control", async ({ page }) => {
    await page.goto("/controls/");
    await hydrated(page, { query: true });
    const rows = page.getByTestId("control");
    await expect(rows).toHaveCount(crosswalk.controls.length);
    // No tier badges or stage tags at list level, and no help panel.
    await expect(page.locator('main [data-testid="control"] [class*="tone-"]')).toHaveCount(0);
    await expect(page.locator('main [data-testid="control"] [aria-label="Lifecycle stages"]')).toHaveCount(0);
    await expect(page.getByTestId("page-help")).toHaveCount(0);
    for (const c of crosswalk.controls) {
      const row = page.locator(`[data-testid="control"]:has(a[data-control-id="${c.id}"])`);
      await expect(row).toHaveAttribute("data-covering", String(covering(c.id)));
      await expect(row.getByTestId("control-agreement")).toHaveText(`Covered by ${covering(c.id)} of ${total} frameworks`);
    }
    await expectAccessible(page);
  });

  for (const sort of ["most-agreed", "least-covered"] as const) {
    test(`sorts ${sort} first, as a flat list kept in the address`, async ({ page }) => {
      await page.goto("/controls/");
      await hydrated(page, { query: true });
      await expect(page.getByTestId("sort-control")).toHaveValue("library");
      expect(await rowIds(page)).toEqual(crosswalk.controls.map((c) => c.id));

      await page.getByTestId("sort-control").selectOption(sort);
      await expect(page).toHaveURL(new RegExp(`[?&]sort=${sort}`));
      await expect(page.getByTestId("control-flat-list")).toBeVisible();
      await expect(page.locator("h2[id^='domain-']")).toHaveCount(0);
      expect(await rowIds(page)).toEqual(expectedOrder(sort));
      const counts = await page.getByTestId("control").evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-covering"))));
      const sorted = [...counts].sort((a, b) => (sort === "most-agreed" ? b - a : a - b));
      expect(counts).toEqual(sorted);

      // A shared link restores the order.
      await page.goto(`/controls/?sort=${sort}`);
      await hydrated(page, { query: true });
      expect(await rowIds(page)).toEqual(expectedOrder(sort));

      await page.getByTestId("sort-control").selectOption("library");
      await expect(page).not.toHaveURL(/sort=/);
      await expect(page.locator("h2[id^='domain-']").first()).toBeVisible();
      expect(await rowIds(page)).toEqual(crosswalk.controls.map((c) => c.id));
    });
  }

  test("the Filters drawer holds the stage filter and shows active filters as chips", async ({ page }) => {
    const stage = crosswalk.lifecycle_stages.find((s) => crosswalk.controls.some((c) => c.lifecycle_stages?.includes(s.id)));
    test.skip(!stage, "no lifecycle stages in this dataset");
    const tagged = crosswalk.controls.filter((c) => c.lifecycle_stages?.includes(stage!.id)).length;
    await page.goto("/controls/");
    await hydrated(page, { query: true });
    const toggle = page.getByTestId("filter-drawer-toggle");
    await expect(toggle).toHaveText("Filters");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByTestId("stage-filter")).toBeHidden();

    await toggle.click();
    await page.getByTestId("stage-filter").locator(`button[data-stage="${stage!.id}"]`).click();
    await expect(toggle).toHaveText("Filters (1)");
    await expect(page.getByTestId("filter-chip")).toHaveText(`Stage ${stage!.number}: ${stage!.name}`);
    await expect(page.getByTestId("control")).toHaveCount(tagged);
    await page.getByTestId("filter-chip").click();
    await expect(page.getByTestId("control")).toHaveCount(crosswalk.controls.length);
    await expect(toggle).toHaveText("Filters");
    await expect(toggle).toBeFocused();

    // Set from the address, the filter shows on the closed drawer.
    await page.goto(`/controls/?stage=${stage!.id}`);
    await hydrated(page, { query: true });
    await expect(page.getByTestId("filter-drawer-toggle")).toHaveText("Filters (1)");
    await expect(page.getByTestId("filter-drawer-panel")).toBeHidden();
    await expect(page.getByTestId("filter-chip")).toHaveCount(1);
    await expect(page.getByTestId("control")).toHaveCount(tagged);
  });
});

test.describe("control page", () => {
  test("rows start closed when more than 4 frameworks map, and Expand all opens them", async ({ page }) => {
    test.skip(!manyFrameworks, "no control with more than 4 frameworks");
    const ids = frameworksFor(manyFrameworks!.id);
    await page.goto(`/controls/${manyFrameworks!.id}/`);
    await hydrated(page);
    await expectPageBasics(page);
    const rows = page.getByTestId("framework-group");
    await expect(rows).toHaveCount(ids.length);
    await expect(page.locator('[data-testid="framework-group"][open]')).toHaveCount(0);
    // At rest a row is one plain line: no links inside the summary.
    await expect(page.locator('[data-testid="framework-group"] > summary a')).toHaveCount(0);
    await expect(page.getByTestId("not-mapped-from")).toHaveText(
      `No mapping from: ${crosswalk.frameworks.filter((f) => !ids.includes(f.id)).map((f) => f.short_name).join(", ")}.`,
    );
    await expectAccessible(page);

    const expand = page.getByTestId("expand-all");
    await expect(expand).toHaveText("Expand all");
    await expand.click();
    await expect(page.locator('[data-testid="framework-group"][open]')).toHaveCount(ids.length);
    await expect(expand).toHaveText("Collapse all");
    await expect(page.getByTestId("mapping").first()).toContainText("Rationale:");
    await expectAccessible(page);
    await expand.click();
    await expect(page.locator('[data-testid="framework-group"][open]')).toHaveCount(0);
  });

  test("rows start open when 4 or fewer frameworks map", async ({ page }) => {
    test.skip(!fewFrameworks, "no control with 1 to 4 frameworks");
    await page.goto(`/controls/${fewFrameworks!.id}/`);
    await hydrated(page);
    const n = frameworksFor(fewFrameworks!.id).length;
    await expect(page.locator('[data-testid="framework-group"][open]')).toHaveCount(n);
    await expect(page.getByTestId("mapping").first()).toBeVisible();
    await expect(page.getByTestId("expand-all")).toHaveText("Collapse all");
  });

  test("a framework anchor opens its closed row", async ({ page }) => {
    test.skip(!manyFrameworks, "no control with more than 4 frameworks");
    const target = frameworksFor(manyFrameworks!.id).at(-1)!;
    await page.goto(`/controls/${manyFrameworks!.id}/#fw-${target}`);
    await hydrated(page);
    const row = page.locator(`#fw-${target}`);
    await expect(row).toHaveAttribute("open", "");
    await expect(row.getByTestId("mapping").first()).toBeVisible();
    await expect(row.getByTestId("mapping").first()).toContainText("Rationale:");
    await expect(row.locator("summary")).toBeInViewport();
    await expect(page.locator('[data-testid="framework-group"][open]')).toHaveCount(1);
  });

  test("the risks section shows only when the control mitigates a risk", async ({ page }) => {
    const mitigates = (id: string) => allRisks.filter((r) => r.mitigating_controls.some((c) => c.control_id === id));
    const without = crosswalk.controls.find((c) => mitigates(c.id).length === 0);
    const withRisks = crosswalk.controls.find((c) => mitigates(c.id).length > 0);
    if (without) {
      await page.goto(`/controls/${without.id}/`);
      await expect(page.locator("h1")).toHaveText(without.title);
      await expect(page.getByTestId("control-risks")).toHaveCount(0);
      await expect(page.locator("main")).not.toContainText("Risks mitigated");
    }
    if (withRisks) {
      await page.goto(`/controls/${withRisks.id}/`);
      const chips = page.getByTestId("control-risk");
      await expect(chips).toHaveCount(mitigates(withRisks.id).length);
      await expect(chips.first().locator("a")).toHaveAttribute("href", `/risks/#risk-${mitigates(withRisks.id)[0].id}`);
    }
  });
});

test.describe("AI risks", () => {
  test("rows start closed, the source notes sit closed at the bottom, and anchors open a row", async ({ page }) => {
    test.skip(allRisks.length === 0, "no risks in this dataset");
    await page.goto("/risks/");
    await hydrated(page, { query: true });
    const risks = page.getByTestId("risk");
    await expect(risks).toHaveCount(allRisks.length);
    await expect(page.locator('[data-testid="risk"][open]')).toHaveCount(0);
    await expect(page.locator('[data-testid="risk"] > summary a')).toHaveCount(0);
    await expect(page.getByTestId("stage-filter")).toBeHidden();

    const tax = crosswalk.risk_taxonomies[0];
    const source = page.getByTestId("taxonomy-source").first();
    await expect(source).not.toHaveAttribute("open", "");
    const n = tax.discrepancies.length;
    await expect(source.locator("summary")).toHaveText(
      n > 0 ? `About this taxonomy's source (the sources disagree on ${n} point${n === 1 ? "" : "s"})` : "About this taxonomy's source",
    );
    // Below the last risk (on a phone its dimension starts closed, so measure the dimension that holds it).
    const lastRisk = (await page.getByTestId("risk-dimension").last().boundingBox())!;
    expect((await source.boundingBox())!.y).toBeGreaterThan(lastRisk.y);
    await expectAccessible(page);

    await source.locator("summary").click();
    if (n > 0) await expect(page.getByTestId("discrepancies").first()).toBeVisible();
    await page.getByTestId("expand-all").click();
    await expect(page.locator('[data-testid="risk"][open]')).toHaveCount(allRisks.length);
    await expectAccessible(page);

    const risk = allRisks[Math.floor(allRisks.length / 2)];
    // Leave the page first, so the anchor is a fresh load with every row closed.
    await page.goto("about:blank");
    await page.goto(`/risks/#risk-${risk.id}`);
    await hydrated(page, { query: true });
    const row = page.locator(`#risk-${risk.id}`);
    await expect(row).toHaveAttribute("open", "");
    await expect(row.locator("summary")).toBeInViewport();
    await expect(row).toContainText("Why these controls");
    await expect(row.getByTestId("risk-control")).toHaveCount(risk.mitigating_controls.length);
    if (risk.mitigating_controls.length > 0) await expect(row.getByTestId("risk-control").first()).toContainText(risk.mitigating_controls[0].rationale);
    await expect(page.locator('[data-testid="risk"][open]')).toHaveCount(1);
  });

  test("a long definition is cut at rest and shown in full when the row opens", async ({ page }) => {
    const long = allRisks.find((r) => r.summary.trim().split(/\s+/).length > 25);
    test.skip(!long, "no definition longer than 25 words");
    await page.goto("/risks/");
    await hydrated(page, { query: true });
    const row = page.locator(`#risk-${long!.id}`);
    // On a phone, later dimensions start closed: open the one that holds the risk.
    const dimension = page.locator('[data-testid="risk-dimension"]').filter({ has: row });
    if ((await dimension.getAttribute("open")) === null) await dimension.locator("> summary").click();
    const summary = row.locator("> summary");
    expect((await summary.innerText()).replace(/\s+/g, " ")).not.toContain(long!.summary);
    await summary.click();
    expect((await summary.innerText()).replace(/\s+/g, " ")).toContain(long!.summary);
  });
});

test.describe("first screen and height", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "sizes are set explicitly; run once");
  });

  async function measure(page: Page, path: string, selector: string, width: number, height: number) {
    await page.setViewportSize({ width, height });
    await page.goto(path);
    await hydrated(page);
    return page.evaluate(
      ({ selector, height }) => {
        const items = [...document.querySelectorAll(selector)];
        const bottoms = items.map((el) => {
          const s = el.querySelector(":scope > summary") ?? el;
          return s.getBoundingClientRect().bottom + window.scrollY;
        });
        return { screens: document.documentElement.scrollHeight / height, inFirst: bottoms.filter((b) => b <= height).length };
      },
      { selector, height },
    );
  }

  test("control library: about 4 screens, 10 rows in the first screen (5 on a phone)", async ({ page }) => {
    const desk = await measure(page, "/controls/", '[data-testid="control"]', 1440, 900);
    expect(desk.screens).toBeLessThanOrEqual(4.5);
    expect(desk.inFirst).toBeGreaterThanOrEqual(10);
    const phone = await measure(page, "/controls/", '[data-testid="control"]', 390, 844);
    expect(phone.inFirst).toBeGreaterThanOrEqual(5);
  });

  test("control page: about 2 screens, evidence under the header, then framework rows", async ({ page }) => {
    test.skip(!manyFrameworks, "no control with more than 4 frameworks");
    const desk = await measure(page, `/controls/${manyFrameworks!.id}/`, '[data-testid="framework-group"]', 1440, 900);
    expect(desk.screens).toBeLessThanOrEqual(2.6);
    expect(desk.inFirst).toBeGreaterThanOrEqual(2);
    const evidence = (await page.getByTestId("evidence-examples").boundingBox())!;
    const header = (await page.locator("main > div").first().boundingBox())!;
    const firstRow = (await page.getByTestId("framework-group").first().boundingBox())!;
    // Full width, straight under the masthead, above the framework rows.
    expect(evidence.width).toBeGreaterThan(header.width * 0.8);
    expect(evidence.y).toBeLessThan(firstRow.y);
    expect(evidence.y - (header.y + header.height)).toBeLessThan(120);
    await expect(page.getByText("Synthetic examples")).toBeVisible();
  });

  test("AI risks: about 5 screens, 3 risks in the first screen, the first risk visible on a phone", async ({ page }) => {
    test.skip(allRisks.length < 3, "fewer than 3 risks");
    const desk = await measure(page, "/risks/", '[data-testid="risk"]', 1440, 900);
    expect(desk.screens).toBeLessThanOrEqual(5.8);
    expect(desk.inFirst).toBeGreaterThanOrEqual(3);
    const phone = await measure(page, "/risks/", '[data-testid="risk"]', 390, 844);
    expect(phone.inFirst).toBeGreaterThanOrEqual(1);
  });
});
