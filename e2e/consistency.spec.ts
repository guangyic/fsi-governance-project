import { expect, test, type Locator, type Page } from "@playwright/test";
import { anchorId } from "../lib/crosswalk";
import { allRisks, crosswalk, expectAccessible, hydrated } from "./helpers";

// One way of doing each thing across the tools: the opened mapping detail, page-level controls, check box
// toggles, control chips, where a deep link lands, and how framework pages and AI risks fit a phone.

const mappingsOf = (requirementId: string) => crosswalk.mappings.filter((m) => m.requirement_id === requirementId);
const has = (id: string) => crosswalk.frameworks.some((f) => f.id === id);
const gapBaseline = has("mas-airg") ? "mas-airg" : crosswalk.frameworks[0].id;
const gapTarget = has("eu-ai-act") ? "eu-ai-act" : crosswalk.frameworks[1].id;
const fwWithMappings = crosswalk.frameworks.find((f) => f.mapping_count > 0)!;
const firstMapped = crosswalk.requirements.find((r) => r.framework_id === fwWithMappings.id && mappingsOf(r.id).length > 0)!;
const frameworksFor = (controlId: string) => new Set(crosswalk.mappings.filter((m) => m.control_id === controlId).map((m) => m.framework_id)).size;
/** A control whose framework rows start closed (more than 4 frameworks map), falling back to any mapped control. */
const controlWithMappings =
  crosswalk.controls.find((c) => frameworksFor(c.id) > 4) ?? crosswalk.controls.find((c) => frameworksFor(c.id) > 0)!;
const riskWithControls = allRisks.find((r) => r.mitigating_controls.length > 0);

/** Opens a closed `<details>` row by selecting its summary, as a reader would. */
async function open(row: Locator) {
  if ((await row.getAttribute("open")) === null) await row.locator("> summary").click();
  await expect(row).toHaveAttribute("open", "");
}

/** The order and look of the first mapping detail inside a row. */
async function detailShape(row: Locator) {
  const item = row.locator("[data-mapping-detail]").first();
  await expect(item).toBeVisible();
  return item.evaluate((el) => {
    const pos = (sel: string) => {
      const node = el.querySelector(sel);
      return node ? [...el.querySelectorAll("*")].indexOf(node) : -1;
    };
    const cs = getComputedStyle(el);
    const facts = el.querySelector('[data-testid="mapping-facts"]');
    return {
      link: pos('[data-testid="mapping-item"]'),
      linkFirst: el.querySelector("a") === el.querySelector('[data-testid="mapping-item"]'),
      href: el.querySelector('[data-testid="mapping-item"]')?.getAttribute("href") ?? "",
      rationale: pos('[data-testid="mapping-rationale"]'),
      rationaleText: el.querySelector('[data-testid="mapping-rationale"]')?.textContent ?? "",
      facts: pos('[data-testid="mapping-facts"]'),
      factsText: [...(facts?.querySelectorAll("li") ?? [])].map((li) => li.textContent?.trim() ?? ""),
      source: (() => {
        const a = [...el.querySelectorAll("a")].find((x) => x.textContent?.startsWith("Source"));
        return a ? [...el.querySelectorAll("*")].indexOf(a) : -1;
      })(),
      style: {
        borderLeft: cs.borderLeftWidth,
        borderTop: cs.borderTopWidth,
        background: cs.backgroundColor,
        paddingLeft: cs.paddingLeft,
        fontSize: cs.fontSize,
      },
      nestedCard: [...el.querySelectorAll("*")].some((x) => {
        const s = getComputedStyle(x);
        return s.borderTopWidth !== "0px" && s.borderBottomWidth !== "0px" && s.backgroundColor !== "rgba(0, 0, 0, 0)" && x.tagName !== "SPAN";
      }),
    };
  });
}

/** The facts line always reads type, confidence, origin, verification, review, in that order (each optional but origin and review). */
function expectFactOrder(facts: string[]) {
  const rank = (f: string) =>
    f.startsWith("Type:") ? 0 : f.startsWith("Confidence:") ? 1 : f.startsWith("Origin:") ? 2 : /Verified|Not verified/.test(f) ? 3 : f.includes("Review:") ? 4 : -1;
  const ranks = facts.map(rank);
  expect(ranks, facts.join(" | ")).not.toContain(-1);
  expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  expect(ranks).toContain(2);
  expect(ranks).toContain(4);
}

test.describe("one mapping detail layout on all four pages", () => {
  test("framework, control, gap, and risk rows open to the same layout", async ({ page }) => {
    const shapes: Record<string, Awaited<ReturnType<typeof detailShape>>> = {};

    await page.goto(`/frameworks/${fwWithMappings.id}/#${anchorId("req", firstMapped.id)}`);
    await hydrated(page);
    const fwRow = page.locator(`#${anchorId("req", firstMapped.id)}`);
    await open(fwRow);
    shapes.framework = await detailShape(fwRow);
    expect(shapes.framework.href).toMatch(/^\/controls\//);

    await page.goto(`/controls/${controlWithMappings.id}/`);
    await hydrated(page);
    const ctlRow = page.getByTestId("framework-group").first();
    await open(ctlRow);
    shapes.control = await detailShape(ctlRow);
    expect(shapes.control.href).toMatch(/^\/frameworks\/.+#req-/);
    expect(shapes.control.source, "a control page shows each mapping's source").toBeGreaterThan(shapes.control.facts);

    await page.goto(`/gap/?baseline=${gapBaseline}&target=${gapTarget}&show=all`);
    await hydrated(page, { query: true });
    const gapRow = page.locator('[data-testid="gap-result-row"]').filter({ has: page.locator("[data-mapping-detail]") }).first();
    await open(gapRow);
    shapes.gap = await detailShape(gapRow);
    expect(shapes.gap.href).toMatch(/^\/controls\//);

    test.skip(!riskWithControls, "no risk with controls");
    await page.goto(`/risks/#${anchorId("risk", riskWithControls!.id)}`);
    await hydrated(page, { query: true });
    const riskRow = page.locator(`#${anchorId("risk", riskWithControls!.id)}`);
    await open(riskRow);
    shapes.risk = await detailShape(riskRow);
    expect(shapes.risk.href).toMatch(/^\/controls\//);

    for (const [name, s] of Object.entries(shapes)) {
      // Linked item, then "Rationale:", then the facts, then Source where one applies.
      expect(s.link, name).toBeGreaterThanOrEqual(0);
      expect(s.linkFirst, name).toBe(true);
      expect(s.rationale, name).toBeGreaterThan(s.link);
      expect(s.rationaleText, name).toMatch(/^Rationale: \S/);
      expect(s.facts, name).toBeGreaterThan(s.rationale);
      if (s.source >= 0) expect(s.source, name).toBeGreaterThan(s.facts);
      expectFactOrder(s.factsText);
      // One treatment: a left rule, no card around it and none inside it.
      expect(s.style, name).toEqual(shapes.framework.style);
      expect(s.style.borderLeft, name).toBe("2px");
      expect(s.style.borderTop, name).toBe("0px");
      expect(s.style.background, name).toBe("rgba(0, 0, 0, 0)");
      expect(s.nestedCard, name).toBe(false);
    }
  });
});

test.describe("page-level controls follow one rule", () => {
  test("the help panel sits in the masthead on every page that has one", async ({ page }) => {
    const paths = ["/matrix/", "/risks/", `/controls/${controlWithMappings.id}/`];
    for (const path of paths) {
      await page.goto(path);
      await hydrated(page);
      await expect(page.getByTestId("page-help"), path).toHaveCount(1);
      // In the masthead: inside the page header, above the page body.
      await expect(page.locator("main header").getByTestId("page-help"), path).toHaveCount(1);
    }
  });

  test("expand buttons read Expand all and Collapse all", async ({ page }) => {
    const cases = [
      { path: `/frameworks/${fwWithMappings.id}/`, testId: "expand-all", query: false },
      ...(frameworksFor(controlWithMappings.id) > 4 ? [{ path: `/controls/${controlWithMappings.id}/`, testId: "expand-all", query: false }] : []),
      { path: `/gap/?baseline=${gapBaseline}&target=${gapTarget}`, testId: "gap-expand-all", query: true },
      { path: "/risks/", testId: "expand-all", query: true },
    ];
    for (const c of cases) {
      await page.goto(c.path);
      await hydrated(page, { query: c.query });
      const button = page.getByTestId(c.testId);
      await expect(button, c.path).toHaveText("Expand all");
      await button.click();
      await expect(button, c.path).toHaveText("Collapse all");
    }
    // The one exception opens groups, not rows, and says so.
    await page.goto("/matrix/?view=list");
    await hydrated(page, { query: true });
    await expect(page.getByTestId("matrix-list-toggle-all")).toHaveText(/^(Expand|Collapse) all domains$/);
  });

  test("check box toggles share one look", async ({ page }) => {
    const looks: Record<string, Record<string, string>> = {};
    const look = (box: Locator) =>
      box.evaluate((el) => {
        const cs = getComputedStyle(el);
        const square = el.querySelector('input[type="checkbox"], span[aria-hidden="true"]')!;
        const sq = getComputedStyle(square);
        return {
          height: cs.height,
          radius: cs.borderTopLeftRadius,
          border: `${cs.borderTopWidth} ${cs.borderTopColor}`,
          fontSize: cs.fontSize,
          fontWeight: cs.fontWeight,
          background: cs.backgroundColor,
          square: `${sq.width}x${sq.height} ${sq.borderTopWidth} ${sq.borderTopLeftRadius}`,
        };
      });
    await page.goto("/matrix/");
    await hydrated(page, { query: true });
    const lens = page.getByTestId("fsi-lens-toggle");
    if (!(await lens.isVisible())) await page.getByTestId("filter-drawer-toggle").click();
    looks.lens = await look(lens);

    await page.goto("/risks/");
    await hydrated(page, { query: true });
    looks.top = await look(page.locator("label").filter({ has: page.getByLabel("ABS top risks only") }));

    const withLinks = crosswalk.frameworks.find((f) => crosswalk.requirement_links.some((l) => l.framework_id === f.id));
    if (withLinks) {
      await page.goto(`/frameworks/${withLinks.id}/`);
      await hydrated(page);
      looks.links = await look(page.locator("label").filter({ has: page.getByTestId("links-toggle") }));
    }

    await page.goto(`/gap/?baseline=${gapBaseline}&target=${gapTarget}`);
    await hydrated(page, { query: true });
    looks.showAll = await look(page.locator("label").filter({ has: page.getByLabel("Show all requirements") }));

    for (const [name, l] of Object.entries(looks)) expect(l, name).toEqual(looks.top);
  });

  test("control chips on framework rows and risk rows share one look and position", async ({ page }, testInfo) => {
    test.skip(!riskWithControls, "no risk with controls");
    const chipLook = async (row: Locator) => {
      const chips = row.locator('> summary [data-testid="control-chips"]');
      await expect(chips).toBeVisible();
      return chips.evaluate((ul) => {
        const li = ul.querySelector("li")!;
        const cs = getComputedStyle(li);
        const summary = ul.closest("summary")!;
        // The first line of the summary (the title) ends above the chips.
        const firstLine = summary.querySelector("p, span.block")!.getBoundingClientRect();
        return {
          look: { fontSize: cs.fontSize, border: `${cs.borderTopWidth} ${cs.borderTopColor}`, radius: cs.borderTopLeftRadius, lineHeight: cs.lineHeight },
          belowTitle: ul.getBoundingClientRect().top >= firstLine.bottom - 1,
          titlesShown: [...ul.querySelectorAll("li")].some((x) => {
            const spans = x.querySelectorAll("span.truncate");
            return [...spans].some((s) => getComputedStyle(s).display !== "none");
          }),
        };
      });
    };
    await page.goto(`/frameworks/${fwWithMappings.id}/#${anchorId("req", firstMapped.id)}`);
    await hydrated(page);
    const fw = await chipLook(page.locator(`#${anchorId("req", firstMapped.id)}`));
    await page.goto(`/risks/#${anchorId("risk", riskWithControls!.id)}`);
    await hydrated(page, { query: true });
    const risk = await chipLook(page.locator(`#${anchorId("risk", riskWithControls!.id)}`));
    expect(risk.look).toEqual(fw.look);
    expect(fw.belowTitle).toBe(true);
    expect(risk.belowTitle).toBe(true);
    // IDs only on phones.
    if (testInfo.project.name === "mobile") {
      expect(fw.titlesShown).toBe(false);
      expect(risk.titlesShown).toBe(false);
    }
  });
});

test.describe("deep links land just below the sticky header", () => {
  async function offset(page: Page, path: string, id: string) {
    await page.goto("about:blank");
    await page.goto(`${path}#${id}`);
    await hydrated(page);
    const target = page.locator(`[id="${id}"]`);
    await expect(target).toBeInViewport();
    await page.waitForTimeout(300);
    return page.evaluate((id) => {
      const el = document.getElementById(id)!;
      // Sticky bars across the top: the site header, and below lg the guide's "On this page" bar (from lg up
      // that bar is a side rail, which does not cover the target).
      const sticky = [...document.querySelectorAll("header, [data-sticky-subnav]")]
        .filter((x) => getComputedStyle(x).position === "sticky" && x.getBoundingClientRect().width > window.innerWidth / 2)
        .map((x) => x.getBoundingClientRect().bottom);
      return { top: el.getBoundingClientRect().top, below: Math.max(...sticky) };
    }, id);
  }

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    test(`at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const fw = crosswalk.frameworks.find((f) => f.requirement_count > 20) ?? fwWithMappings;
      const req = crosswalk.requirements.filter((r) => r.framework_id === fw.id)[15] ?? firstMapped;
      const cases: [string, string][] = [
        ["/methodology/", "limitations"],
        ["/about/", "author"],
        [`/frameworks/${fw.id}/`, anchorId("req", req.id)],
        ["/guide/", "glossary"],
      ];
      if (allRisks.length > 5) cases.push(["/risks/", anchorId("risk", allRisks[allRisks.length - 5].id)]);
      for (const [path, id] of cases) {
        const o = await offset(page, path, id);
        const gap = o.top - o.below;
        expect(gap, `${path}#${id}: target at ${o.top}, sticky bars end at ${o.below}`).toBeGreaterThanOrEqual(0);
        expect(gap, `${path}#${id}: target at ${o.top}, sticky bars end at ${o.below}`).toBeLessThanOrEqual(16);
      }
    });
  }
});

test.describe("phones", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "sizes are set explicitly; run once");
  });

  test("every framework page shows its first requirement row in the first screen at 390x844", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const f of crosswalk.frameworks.filter((x) => x.requirement_count > 0)) {
      await page.goto(`/frameworks/${f.id}/`);
      await hydrated(page);
      const box = await page.evaluate(() => {
        const row = [...document.querySelectorAll('[data-testid="requirement"]')].find((el) => el.getBoundingClientRect().height > 0)!;
        const r = row.getBoundingClientRect();
        return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY };
      });
      expect(box.top, `${f.id}: first row starts at ${box.top}`).toBeLessThan(844);
      if (f.id === "mas-mindforge" || f.id === "mas-airg") expect(box.bottom, `${f.id}: first row ends at ${box.bottom}`).toBeLessThanOrEqual(900);
      // The official source and its retrieval date stay visible.
      await expect(page.getByTestId("framework-source").locator(`a[href="${f.source_url}"]`)).toBeVisible();
      await expect(page.getByTestId("framework-source").locator("time")).toBeVisible();
    }
  });

  test("AI risks fits a phone in about 6 screens, shows the first risks, and keeps deep links working", async ({ page }) => {
    test.skip(allRisks.length < 4, "too few risks");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/risks/");
    await hydrated(page, { query: true });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(height / 844, "screens at 390x844").toBeLessThanOrEqual(6);
    for (const risk of await page.getByTestId("risk").all().then((all) => all.slice(0, 3))) await expect(risk).toBeVisible();
    await expect(page.getByTestId("risk").first()).toBeInViewport();
    await expectAccessible(page);

    // A risk in a dimension that starts closed opens from a deep link.
    const last = allRisks[allRisks.length - 1];
    await page.goto("about:blank");
    await page.goto(`/risks/#${anchorId("risk", last.id)}`);
    await hydrated(page, { query: true });
    const row = page.locator(`#${anchorId("risk", last.id)}`);
    await expect(row).toHaveAttribute("open", "");
    await expect(row.locator("> summary")).toBeInViewport();

    // Choosing a dimension shows its risks open.
    await page.goto("/risks/");
    await hydrated(page, { query: true });
    await page.getByLabel("Risk dimension").selectOption(last.dimension);
    await expect(page).toHaveURL(/[?&]dimension=/);
    await expect(page.locator(`#${anchorId("risk", last.id)}`)).toBeVisible();
  });
});
