import { expect, test } from "@playwright/test";
import { crosswalk, expectNoHorizontalOverflow, hydrated } from "./helpers";

// Fixes from the whole-site check after the restructure: one framework count for a control on every
// page, the Filters drawer closing on Escape, the matrix jump link naming its target, and the risks
// toolbar fitting a 320px screen.

const total = crosswalk.frameworks.length;

/** Frameworks that cover the control in full or in part: any mapping other than "related". */
function covering(controlId: string): number {
  return new Set(
    crosswalk.mappings.filter((m) => m.control_id === controlId && m.relationship !== "related").map((m) => m.framework_id),
  ).size;
}

/** Frameworks with any mapping to the control, "related" included. */
function mapping(controlId: string): number {
  return new Set(crosswalk.mappings.filter((m) => m.control_id === controlId).map((m) => m.framework_id)).size;
}

// The control where the two counts differ most, so the test tells them apart, plus the first control.
const differing = [...crosswalk.controls].sort((a, b) => mapping(b.id) - covering(b.id) - (mapping(a.id) - covering(a.id)))[0];
const samples = [...new Map([crosswalk.controls[0], differing].map((c) => [c.id, c])).values()];

test.describe("one framework count per control", () => {
  for (const control of samples) {
    test(`${control.id}: the control page and the control library agree`, async ({ page }) => {
      const expected = `${covering(control.id)} of ${total}`;
      await page.goto("/controls/");
      await hydrated(page, { query: true });
      const row = page.locator(`[data-testid="control"]:has(a[data-control-id="${control.id}"])`);
      await expect(row.getByTestId("control-agreement")).toHaveText(`Covered by ${expected} frameworks`);

      await page.goto(`/controls/${control.id}/`);
      const fact = page.locator("main dl div").filter({ has: page.getByText("Frameworks covering it", { exact: true }) });
      await expect(fact.locator("dd")).toHaveText(expected);
    });
  }
});

test("the Filters drawer closes on Escape and returns focus to its button", async ({ page }) => {
  await page.goto("/matrix/");
  await hydrated(page, { query: true });
  const toggle = page.getByTestId("filter-drawer-toggle");
  const panel = page.getByTestId("filter-drawer-panel");
  await toggle.click();
  await expect(panel).toBeVisible();
  await panel.locator("button").first().focus();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
  // Escape on a closed drawer does nothing.
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});

test("the matrix jump link names the heading it leads to", async ({ page }) => {
  await page.goto("/matrix/");
  const link = page.locator('main a[href="#summary-heading"]');
  await expect(link).toHaveText(await page.locator("#summary-heading").innerText());
});

test("the AI risks toolbar fits a 320px screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/risks/");
  await hydrated(page, { query: true });
  await expectNoHorizontalOverflow(page);
});
