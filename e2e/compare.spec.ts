import { expect, test, type Page } from "@playwright/test";
import { gapControlSummary } from "../lib/crosswalk";
import { crosswalk, expectAccessible, expectPageBasics, gapPair, hydrated, lensFrameworks } from "./helpers";

// The Compare pages (/matrix/ and /gap/) after the restructure: the "Frameworks" agreement column and its
// sort, the Filters drawer, collapsed rows, the gap analysis's control-level summary, and the first-screen
// targets. Expectations come from dist/crosswalk.json and are computed here from the raw mappings, so the
// tests check the page against the data rather than against the page's own code.

const STRONG = new Set(["equivalent", "broader"]);
const strength = (relationship: string) => (STRONG.has(relationship) ? 1 : relationship === "related" ? 0 : 0.5);

/** Highest strength of any mapping from the framework to the control (0 when none, or related only). */
function frameworkStrength(frameworkId: string, controlId: string): number {
  let best = 0;
  for (const m of crosswalk.mappings) {
    if (m.framework_id === frameworkId && m.control_id === controlId) best = Math.max(best, strength(m.relationship));
  }
  return best;
}

/** How many of the frameworks cover the control in full or in part. */
function covering(frameworkIds: readonly string[], controlId: string): number {
  return frameworkIds.filter((f) => frameworkStrength(f, controlId) > 0).length;
}

const allIds = crosswalk.frameworks.map((f) => f.id);

async function gridRows(page: Page) {
  return page.getByTestId("matrix-table").locator("tbody tr[data-control-id]");
}

async function agreementColumn(page: Page) {
  const rows = await gridRows(page);
  return rows.evaluateAll((els) =>
    els.map((el) => ({
      id: el.getAttribute("data-control-id")!,
      covering: Number(el.querySelector('[data-testid="agreement"]')?.getAttribute("data-covering")),
      text: el.querySelector('[data-testid="agreement"]')?.textContent?.trim() ?? "",
    })),
  );
}

/** Visible interactive elements inside `root` whose top edge is above `y`. */
async function interactiveAbove(page: Page, rootTestId: string, y: number) {
  return page.getByTestId(rootTestId).evaluate((root, limit) => {
    const all = root.querySelectorAll<HTMLElement>('a[href], button, select, input, textarea, summary, [tabindex="0"]');
    return [...all].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && r.top < limit;
    }).length;
  }, y);
}

test.describe("matrix: the Frameworks column and its sort", () => {
  test("each row shows how many frameworks shown cover the control, with and without the lens", async ({ page }) => {
    await page.goto("/matrix/?view=grid");
    await hydrated(page, { query: true });
    const column = await agreementColumn(page);
    expect(column).toHaveLength(crosswalk.controls.length);
    for (const row of column) {
      const expected = covering(allIds, row.id);
      expect(row.covering, row.id).toBe(expected);
      expect(row.text, row.id).toBe(`${expected} of ${allIds.length} frameworks`);
    }

    test.skip(lensFrameworks.length === 0, "no framework is flagged for the Singapore core 5");
    await page.goto("/matrix/?view=grid&lens=fsi");
    await hydrated(page, { query: true });
    const lensIds = lensFrameworks.map((f) => f.id);
    for (const row of await agreementColumn(page)) {
      expect(row.text, row.id).toBe(`${covering(lensIds, row.id)} of ${lensIds.length} frameworks`);
    }
  });

  test("the sort select orders by agreement, the order is kept in the address, and sorted views list flat", async ({ page }) => {
    await page.goto("/matrix/?view=grid");
    await hydrated(page, { query: true });
    // The same labelled select as the control library. Narrow screens keep it in the Filters drawer.
    const sort = page.getByTestId("sort-control");
    if (!(await sort.isVisible())) await page.getByTestId("filter-drawer-toggle").click();
    await expect(page.getByLabel("Sort", { exact: true })).toHaveCount(1);
    expect(await sort.locator("option").allTextContents()).toEqual(["Library order", "Most agreed first", "Least covered first"]);
    const table = page.getByTestId("matrix-table");
    await expect(sort).toHaveValue("library");
    await expect(table.locator('tbody th[scope="rowgroup"]')).toHaveCount(new Set(crosswalk.controls.map((c) => c.domain)).size);

    await sort.selectOption({ label: "Most agreed first" });
    await expect(page).toHaveURL(/[?&]sort=most-agreed/);
    await expect(sort).toHaveValue("most-agreed");
    await expect(table.locator('tbody th[scope="rowgroup"]')).toHaveCount(0);
    await expect(page.getByTestId("matrix-count")).toContainText("most agreed first, without domain groups");
    let order = (await agreementColumn(page)).map((r) => r.covering);
    expect(order).toHaveLength(crosswalk.controls.length);
    expect(order).toEqual([...order].sort((a, b) => b - a));
    await expect(table.locator("thead th[aria-sort]")).toHaveAttribute("aria-sort", "descending");
    // Ties keep library order.
    const ids = (await agreementColumn(page)).map((r) => r.id);
    const libraryIndex = new Map(crosswalk.controls.map((c, i) => [c.id, i]));
    for (let i = 1; i < ids.length; i++) {
      if (order[i] === order[i - 1]) expect(libraryIndex.get(ids[i])!).toBeGreaterThan(libraryIndex.get(ids[i - 1])!);
    }

    await sort.selectOption({ label: "Least covered first" });
    await expect(page).toHaveURL(/[?&]sort=least-covered/);
    await expect(table.locator("thead th[aria-sort]")).toHaveAttribute("aria-sort", "ascending");
    order = (await agreementColumn(page)).map((r) => r.covering);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBe(Math.min(...crosswalk.controls.map((c) => covering(allIds, c.id))));

    await sort.selectOption({ label: "Library order" });
    await expect(page).not.toHaveURL(/sort=/);
    expect((await agreementColumn(page)).map((r) => r.id)).toEqual(crosswalk.controls.map((c) => c.id));

    // The column header is a sort control too: library, then most agreed, then least covered.
    const header = page.getByTestId("agreement-sort");
    await header.click();
    await expect(page).toHaveURL(/[?&]sort=most-agreed/);
    await header.click();
    await expect(page).toHaveURL(/[?&]sort=least-covered/);
    await header.click();
    await expect(page).not.toHaveURL(/sort=/);
  });

  test("a sorted address works on its own, in the list layout too", async ({ page }) => {
    await page.goto("/matrix/?view=list&sort=most-agreed");
    await hydrated(page, { query: true });
    const list = page.getByTestId("matrix-list");
    // Flat: no domain sections.
    await expect(list.locator('details[data-expandable="section"]')).toHaveCount(0);
    const rows = list.locator("li[data-control-id]");
    await expect(rows).toHaveCount(crosswalk.controls.length);
    const counts = await rows.evaluateAll((els) =>
      els.map((el) => Number(el.querySelector('[data-testid="agreement"]')?.getAttribute("data-covering"))),
    );
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  test("a framework whose mappings are all related only explains its 0%", async ({ page }) => {
    const allRelated = crosswalk.frameworks.filter((f) => {
      const ms = crosswalk.mappings.filter((m) => m.framework_id === f.id);
      return ms.length > 0 && ms.every((m) => m.relationship === "related");
    });
    await page.goto("/matrix/");
    await hydrated(page, { query: true });
    const notes = page.getByTestId("coverage-summary").getByTestId("all-related-note");
    await expect(notes).toHaveCount(allRelated.length);
    for (const f of allRelated) {
      await expect(page.getByTestId("coverage-summary").locator(`tr[data-framework-id="${f.id}"]`)).toContainText(
        "All mappings are related only, which coverage does not count.",
      );
    }
    await expect(page.locator('section[aria-labelledby="summary-heading"]')).toContainText("Coverage is not compliance.");
  });
});

test.describe("matrix: Filters drawer", () => {
  test("holds the layout and stage chips, counts active filters, and shows chips set from the address", async ({ page }) => {
    const stage = crosswalk.lifecycle_stages.find((s) => crosswalk.controls.some((c) => c.lifecycle_stages?.includes(s.id)));
    test.skip(!stage, "no stage-tagged controls in this dataset");
    await page.goto("/matrix/?view=grid");
    await hydrated(page, { query: true });
    const toggle = page.getByTestId("filter-drawer-toggle");
    const panel = page.getByTestId("filter-drawer-panel");
    await expect(toggle).toHaveText("Filters");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(panel).toBeHidden();
    await expect(page.getByRole("button", { name: "Grid", exact: true })).toBeHidden();

    await toggle.click();
    await expect(panel).toBeVisible();
    await expect(page.getByRole("button", { name: "Grid", exact: true })).toBeVisible();
    const chip = page.getByTestId("stage-filter").locator(`button[data-stage="${stage!.id}"]`);
    // Short visible label, full stage name in the accessible name.
    await expect(chip).toContainText(String(stage!.number));
    await expect(chip).toHaveAccessibleName(new RegExp(`${stage!.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    await chip.click();
    await expect(page).toHaveURL(new RegExp(`[?&]stage=${stage!.id}`));
    await expect(toggle).toHaveText("Filters (1)");
    await expectAccessible(page);

    // From the address alone, with the drawer closed, the active filter still shows.
    await page.goto(`/matrix/?view=grid&stage=${stage!.id}`);
    await hydrated(page, { query: true });
    await expect(panel).toBeHidden();
    await expect(toggle).toHaveText("Filters (1)");
    const active = page.getByTestId("filter-chip");
    await expect(active).toHaveCount(1);
    await expect(active).toHaveAccessibleName(`Remove filter: Stage ${stage!.number}: ${stage!.name}`);
    await expect(page.getByTestId("matrix-table").locator("tbody tr[data-control-id]")).toHaveCount(
      crosswalk.controls.filter((c) => c.lifecycle_stages?.includes(stage!.id)).length,
    );
    await active.click();
    await expect(page).not.toHaveURL(/stage=/);
    await expect(toggle).toHaveText("Filters");
    await expect(toggle).toBeFocused();
  });
});

test.describe("matrix: collapsed list rows", () => {
  test("list rows are closed at rest, carry no links in the summary, and open to the detail", async ({ page }) => {
    await page.goto("/matrix/?view=list");
    await hydrated(page, { query: true });
    const rows = page.getByTestId("matrix-row");
    await expect(rows).toHaveCount(crosswalk.controls.length);
    await expect(page.locator('[data-testid="matrix-row"][open]')).toHaveCount(0);
    await expect(page.getByTestId("matrix-list").locator("summary a, summary button")).toHaveCount(0);
    await expectAccessible(page);

    const first = rows.first();
    const control = crosswalk.controls[0];
    await first.locator("summary").click();
    await expect(first).toHaveAttribute("open", "");
    await expect(first.getByRole("link", { name: `Open ${control.id}` })).toHaveAttribute("href", `/controls/${control.id}/`);
    // A few rows open, for the accessibility scan with detail showing.
    for (let i = 1; i < Math.min(4, crosswalk.controls.length); i++) await rows.nth(i).locator("summary").click();
    await expectAccessible(page);
  });
});

test.describe("matrix: first screen", () => {
  test("at 1440 by 900, at least 8 data rows show, with at most 12 controls above them", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop width only");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/matrix/");
    await hydrated(page, { query: true });
    const rows = page.getByTestId("matrix-table").locator("tbody tr[data-control-id]");
    const boxes = await rows.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom));
    const inFirstScreen = boxes.filter((bottom) => bottom <= 900).length;
    expect(inFirstScreen).toBeGreaterThanOrEqual(Math.min(8, crosswalk.controls.length));
    const firstTop = (await rows.first().boundingBox())!.y;
    expect(await interactiveAbove(page, "compare-body", firstTop)).toBeLessThanOrEqual(12);
  });

  test("at 390 by 844, the one-line filter bar is followed by at least 3 list rows", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "phone width only");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/matrix/");
    await hydrated(page, { query: true });
    await expect(page.getByTestId("matrix-list")).toBeVisible();
    // One line: the domain select and the Filters button share a row.
    const select = (await page.getByLabel("Domain").boundingBox())!;
    const filters = (await page.getByTestId("filter-drawer-toggle").boundingBox())!;
    expect(Math.abs(select.y + select.height / 2 - (filters.y + filters.height / 2))).toBeLessThan(4);
    const rows = page.getByTestId("matrix-list").locator("li[data-control-id]");
    const bottoms = await rows.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom));
    expect(bottoms.filter((b) => b <= 844).length).toBeGreaterThanOrEqual(Math.min(3, crosswalk.controls.length));
    await expectPageBasics(page);
  });
});

// ---------------------------------------------------------------- Gap analysis

const REAL_PAIR = { baseline: "mas-airg", target: "eu-ai-act" };
const hasRealPair = [REAL_PAIR.baseline, REAL_PAIR.target].every((id) => crosswalk.frameworks.some((f) => f.id === id));

test.describe("gap: control-level summary", () => {
  test("MAS AIRG to EU AI Act: the counts and lists agree with the data and with the requirement rows", async ({ page }) => {
    test.skip(!hasRealPair, "MAS AIRG or the EU AI Act is not in this dataset");
    const { baseline, target } = REAL_PAIR;
    const expected = gapControlSummary(crosswalk, baseline, target, crosswalk.controls);

    // Independent of the library: the controls the target calls for, and the baseline's strength on each.
    const calledFor = new Set(
      crosswalk.mappings.filter((m) => m.framework_id === target && m.relationship !== "related").map((m) => m.control_id),
    );
    expect(expected.not_covered.length + expected.covered_in_part.length + expected.covered.length).toBe(calledFor.size);
    for (const item of expected.not_covered) expect(frameworkStrength(baseline, item.control_id), item.control_id).toBe(0);
    for (const item of [...expected.covered_in_part, ...expected.covered])
      expect(frameworkStrength(baseline, item.control_id), item.control_id).toBeGreaterThan(0);

    await page.goto(`/gap/?baseline=${baseline}&target=${target}`);
    await hydrated(page, { query: true });
    const summary = page.getByTestId("gap-control-summary");
    const notCovered = page.getByTestId("gap-controls-not-covered");
    const inPart = page.getByTestId("gap-controls-covered-in-part");
    await expect(notCovered).toHaveAttribute("data-count", String(expected.not_covered.length));
    await expect(inPart).toHaveAttribute("data-count", String(expected.covered_in_part.length));
    await expect(notCovered.locator("h3")).toContainText(`(${expected.not_covered.length})`);
    await expect(inPart.locator("h3")).toContainText(`(${expected.covered_in_part.length})`);
    await expect(summary).toContainText(`calls for ${calledFor.size} controls`);
    await expect(summary).toContainText(`fully covers ${expected.covered.length}`);

    // The not-covered chips name exactly the expected controls, in library order, and link to them.
    const chipIds = await notCovered.getByTestId("gap-control-chip").evaluateAll((els) => els.map((el) => el.getAttribute("data-control-id")));
    expect(chipIds).toEqual(expected.not_covered.slice(0, 10).map((i) => i.control_id));
    if (expected.not_covered.length > 0) {
      await expect(notCovered.getByTestId("gap-control-chip").first()).toHaveAttribute("href", `/controls/${expected.not_covered[0].control_id}/`);
      // Why "0 gaps" can sit beside uncovered controls.
      await expect(page.getByTestId("gap-control-summary-note")).toContainText("uncovered controls can sit inside partly covered requirements");
    }

    // Lists over 10 show 10 and a "Show all n" button.
    const inPartChips = inPart.getByTestId("gap-control-chip");
    if (expected.covered_in_part.length > 10) {
      await expect(inPartChips).toHaveCount(10);
      const more = inPart.getByTestId("gap-controls-show-all");
      await expect(more).toHaveText(`Show all ${expected.covered_in_part.length}`);
      await more.click();
      await expect(inPartChips).toHaveCount(expected.covered_in_part.length);
      await expect(more).toHaveAttribute("aria-expanded", "true");
    } else {
      await expect(inPartChips).toHaveCount(expected.covered_in_part.length);
    }

    // Consistency: every control listed as not covered appears in a listed requirement that is not covered.
    const rows = page.getByTestId("gap-result");
    const rowChips = await rows.evaluateAll((els) =>
      els.map((el) => ({
        status: el.getAttribute("data-status"),
        text: el.querySelector('[data-testid="gap-result-chips"]')?.textContent ?? "",
      })),
    );
    for (const item of expected.not_covered) {
      const hit = rowChips.find((r) => r.status !== "covered" && r.text.includes(`Not covered: ${item.control_id}`));
      expect(hit, `${item.control_id} is listed as not covered but no requirement row shows it`).toBeTruthy();
    }
    await expectAccessible(page);
  });

  test("at 1440 by 900 the first screen shows the summary sentence, the four counts, and the start of the control summary", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop width only");
    test.skip(!hasRealPair, "MAS AIRG or the EU AI Act is not in this dataset");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/gap/?baseline=${REAL_PAIR.baseline}&target=${REAL_PAIR.target}`);
    await hydrated(page, { query: true });
    await expect(page.getByTestId("gap-status")).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("gap-summary")).toBeInViewport({ ratio: 1 });
    for (const status of ["gap", "partly-covered", "covered", "not-assessed"]) {
      await expect(page.getByTestId(`gap-count-${status}`)).toBeInViewport();
    }
    await expect(page.getByTestId("gap-control-summary").locator("h2")).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("gap-controls-not-covered").locator("h3")).toBeInViewport({ ratio: 1 });
    // With rows collapsed, the whole result is a few screens, not ten.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(height / 900).toBeLessThanOrEqual(4);
  });
});

test.describe("gap: requirement rows", () => {
  test("rows are closed at rest with plain-text chips, and open to the controls, rationale, and links", async ({ page }) => {
    test.skip(crosswalk.frameworks.length < 2, "needs two frameworks");
    const { baseline, target } = hasRealPair ? REAL_PAIR : { baseline: gapPair().baseline.id, target: gapPair().target.id };
    await page.goto(`/gap/?baseline=${baseline}&target=${target}`);
    await hydrated(page, { query: true });
    const rows = page.getByTestId("gap-result-row");
    test.skip((await rows.count()) === 0, "nothing to list for this pair");
    await expect(page.locator('[data-testid="gap-result-row"][open]')).toHaveCount(0);
    await expect(page.getByTestId("gap-results").locator("summary a, summary button")).toHaveCount(0);
    await expectAccessible(page);

    const first = rows.first();
    await first.locator("summary").click();
    await expect(first).toHaveAttribute("open", "");
    await expect(first.locator('a[href^="/controls/"]').first()).toBeVisible();
    await expect(first.getByTestId("mapping-facts").first()).toContainText("Type: ");
    await expect(first.locator(`a[href^="/frameworks/${target}/#req-"]`)).toBeVisible();

    // "Expand all" opens every row; the scan runs with all detail showing.
    const expandAll = page.getByTestId("gap-expand-all");
    await expandAll.click();
    await expect(page.locator('[data-testid="gap-result-row"]:not([open])')).toHaveCount(0);
    await expect(expandAll).toHaveAttribute("aria-expanded", "true");
    await expectAccessible(page);
  });

  test("the pickers use the new labels and the page has no help panel", async ({ page }) => {
    await page.goto("/gap/");
    await hydrated(page, { query: true });
    await expect(page.getByLabel("You already follow")).toHaveAttribute("data-testid", "baseline-select");
    await expect(page.getByLabel("You want to check")).toHaveAttribute("data-testid", "target-select");
    await expect(page.getByTestId("page-help")).toHaveCount(0);
    await expect(page.getByTestId("gap-control-summary")).toHaveCount(0);
  });
});
