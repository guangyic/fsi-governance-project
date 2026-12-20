import { expect, test } from "@playwright/test";
import {
  allRisks,
  crosswalk,
  expectAccessible,
  expectPageBasics,
  gapPair,
  hydrated,
  lensFrameworks,
  sampleControl,
  sampleFramework,
} from "./helpers";

// Data-agnostic smoke tests: every id and count comes from dist/crosswalk.json,
// so the suite passes on the fixture dataset and on the real dataset.

const DOWNLOADS = [
  "canonical_controls.csv",
  "crosswalk.json",
  "frameworks.csv",
  "mappings.csv",
  "requirement_links.csv",
  "requirements.csv",
  "risk_control_mappings.csv",
  "risks.csv",
];

test.describe("home", () => {
  test("shows the headline counts and entry points", async ({ page }) => {
    await page.goto("/");
    await expectPageBasics(page);
    await expect(page.getByTestId("stat-frameworks")).toHaveText(crosswalk.frameworks.length.toLocaleString("en-GB"));
    await expect(page.getByTestId("stat-requirements")).toHaveText(crosswalk.requirements.length.toLocaleString("en-GB"));
    await expect(page.getByTestId("stat-canonical-controls")).toHaveText(crosswalk.controls.length.toLocaleString("en-GB"));
    await expect(page.getByTestId("stat-mappings")).toHaveText(crosswalk.mappings.length.toLocaleString("en-GB"));
    // "Data as of" lives in the footer only.
    await expect(page.locator(`footer time[datetime="${crosswalk.data_as_of}"]`)).toBeVisible();
    await expect(page.locator("main")).not.toContainText("Data as of");
    const main = page.locator("main");
    for (const href of ["/matrix/", "/gap/", "/controls/", "/downloads/", "/methodology/#limitations"]) {
      await expect(main.locator(`a[href="${href}"]`).first()).toBeVisible();
    }
    await expectAccessible(page);
  });

  test("the Singapore core 5 coverage on the home page matches the matrix with the lens on", async ({ page }) => {
    test.skip(lensFrameworks.length === 0, "no framework is flagged for the Singapore core 5");
    await page.goto("/");
    const homeRows = page.getByTestId("home-coverage").locator("tbody tr");
    await expect(homeRows).toHaveCount(lensFrameworks.length);
    // Lens frameworks keep the order of the dataset.
    expect(await homeRows.evaluateAll((els) => els.map((el) => el.getAttribute("data-framework-id")))).toEqual(
      lensFrameworks.map((f) => f.id),
    );
    const homeCells = await homeRows.evaluateAll((els) => els.map((el) => el.querySelectorAll("td")[0]?.textContent?.trim()));
    await expect(page.getByTestId("home-coverage")).toContainText("Coverage is not compliance");

    await page.goto("/matrix/?lens=fsi");
    await hydrated(page, { query: true });
    await expect(page.getByTestId("fsi-lens-toggle")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("fsi-lens-toggle")).toContainText("Singapore core 5");
    const rows = page.getByTestId("coverage-summary").locator("tbody tr");
    await expect(rows).toHaveCount(lensFrameworks.length);
    expect(await rows.evaluateAll((els) => els.map((el) => el.getAttribute("data-framework-id")))).toEqual(
      lensFrameworks.map((f) => f.id),
    );
    // With every control shown, the matrix's "Controls covered" equals the home page figure.
    const matrixCells = await rows.evaluateAll((els) => els.map((el) => el.querySelectorAll("td")[0]?.textContent?.trim()));
    expect(matrixCells).toEqual(homeCells);
  });
});

test.describe("navigation", () => {
  test("primary navigation reaches every section", async ({ page, isMobile }) => {
    await page.goto("/");
    await hydrated(page);
    const nav = page.getByRole("navigation", { name: "Primary" });
    const menu = page.getByRole("button", { name: "Menu" });
    if (isMobile) {
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      await expect(nav.getByRole("link", { name: "About" })).toBeHidden();
      await menu.click();
      await expect(menu).toHaveAttribute("aria-expanded", "true");
      await expectAccessible(page);
    } else {
      await expect(menu).toBeHidden();
    }
    await nav.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about\/$/);
    await expect(page.locator("h1")).toHaveText("About");
    await expect(page.getByRole("navigation", { name: "Primary" }).locator('[aria-current="page"]')).toHaveCount(1);

    // Methodology and the data page sit in the footer; no navigation item is current there.
    await page.getByRole("contentinfo").getByRole("link", { name: "Methodology", exact: true }).click();
    await expect(page).toHaveURL(/\/methodology\/$/);
    await expect(page.locator("h1")).toHaveText("Methodology");
    await expect(page.getByRole("navigation", { name: "Primary" }).locator('[aria-current="page"]')).toHaveCount(0);
  });

  test("the skip link moves focus to the main content", async ({ page }) => {
    await page.goto("/");
    await hydrated(page);
    await page.keyboard.press("Tab");
    const skip = page.locator('a[href="#main"]');
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();
  });

  test("unknown addresses show the not found page", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist/");
    expect(response?.status()).toBe(404);
    await expect(page.locator("h1")).toHaveText("Page not found");
    await expect(page.locator("main")).toHaveCount(1);
    await expectAccessible(page);
  });
});

test.describe("frameworks list", () => {
  test("lists every framework", async ({ page }) => {
    await page.goto("/frameworks/");
    await hydrated(page, { query: true });
    await expectPageBasics(page);
    const cards = page.getByTestId("framework-list").locator("> li");
    await expect(cards).toHaveCount(crosswalk.frameworks.length);
    for (const f of crosswalk.frameworks.slice(0, 3)) {
      await expect(page.locator(`[data-framework-id="${f.id}"]`)).toContainText(f.name);
    }
    await expectAccessible(page);
  });

  test("the Singapore core 5 toggle filters the frameworks and is linkable", async ({ page }) => {
    test.skip(lensFrameworks.length === 0, "no framework is flagged for the Singapore core 5");
    await page.goto("/frameworks/");
    await hydrated(page, { query: true });
    const toggle = page.getByTestId("fsi-lens-toggle");
    const cards = page.getByTestId("framework-list").locator("> li");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/[?&]lens=fsi/);
    await expect(cards).toHaveCount(lensFrameworks.length);
    const shown = await cards.evaluateAll((els) => els.map((el) => el.getAttribute("data-framework-id")));
    expect(shown).toEqual(lensFrameworks.map((f) => f.id));
    await expect(page.getByTestId("framework-count")).toContainText(`Showing ${lensFrameworks.length} of`);
    await expectAccessible(page);

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(cards).toHaveCount(crosswalk.frameworks.length);

    // The lens is driven by the address, so a link to it works on its own.
    await page.goto("/frameworks/?lens=fsi");
    await hydrated(page, { query: true });
    await expect(page.getByTestId("fsi-lens-toggle")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("framework-list").locator("> li")).toHaveCount(lensFrameworks.length);
  });
});

test.describe("framework detail", () => {
  test("shows metadata, requirements, and mapped controls", async ({ page }) => {
    const fw = sampleFramework;
    const requirements = crosswalk.requirements.filter((r) => r.framework_id === fw.id);
    const mappings = crosswalk.mappings.filter((m) => m.framework_id === fw.id);
    await page.goto(`/frameworks/${fw.id}/`);
    await hydrated(page);
    await expectPageBasics(page);
    await expect(page.locator("h1")).toHaveText(fw.name);
    // Version and publisher live in a closed disclosure; the official source and retrieval date stay visible.
    const meta = page.getByTestId("framework-meta");
    await expect(meta).toContainText(fw.publisher);
    await expect(meta).toContainText(fw.version);
    await expect(meta.locator(`a[href="${fw.source_url}"]`).first()).toBeAttached();
    const source = page.getByTestId("framework-source");
    await expect(source.locator(`a[href="${fw.source_url}"]`).first()).toBeVisible();
    await expect(source.locator(`time[datetime="${fw.retrieved_on}"]`)).toBeVisible();
    await expect(page.getByTestId("requirement")).toHaveCount(requirements.length);
    await expect(page.getByTestId("mapping")).toHaveCount(mappings.length);
    const unmapped = requirements.filter((r) => !mappings.some((m) => m.requirement_id === r.id));
    await expect(page.getByTestId("unmapped")).toHaveCount(unmapped.length);
    if (mappings.length > 0) {
      await expect(page.getByTestId("mapping").first()).toContainText(/Origin: (official|analyst)/);
    }
    await expectAccessible(page);
  });

  test("the text filter narrows the requirements", async ({ page }) => {
    const fw = sampleFramework;
    const requirements = crosswalk.requirements.filter((r) => r.framework_id === fw.id);
    test.skip(requirements.length === 0, "the sample framework has no requirements");
    await page.goto(`/frameworks/${fw.id}/`);
    await hydrated(page);
    const filter = page.getByLabel("Search requirements");
    await filter.fill(requirements[0].title);
    const shown = page.getByTestId("requirement");
    await expect(shown.first()).toContainText(requirements[0].title);
    expect(await shown.count()).toBeLessThanOrEqual(requirements.length);
    await filter.fill("zzzz no such requirement zzzz");
    await expect(shown).toHaveCount(0);
    await expect(page.getByTestId("requirement-count")).toContainText("Showing 0 of");
    await filter.fill("");
    await expect(shown).toHaveCount(requirements.length);
  });

  test("mapping origin shows as plain text on each mapping, with no origin filter", async ({ page }) => {
    // The origin filter was removed (every mapping today is analyst judgement); the origin stays on each mapping.
    const fw = sampleFramework;
    const mappings = crosswalk.mappings.filter((m) => m.framework_id === fw.id);
    test.skip(mappings.length === 0, "the sample framework has no mappings");
    const official = mappings.filter((m) => m.mapping_origin === "official").length;
    await page.goto(`/frameworks/${fw.id}/`);
    await hydrated(page);
    await expect(page.getByRole("group", { name: "Mapping origin" })).toHaveCount(0);
    const explorer = page.locator("section[aria-labelledby='requirements-heading']");
    await expect(explorer.locator('[data-testid="mapping"][data-origin="official"]')).toHaveCount(official);
    await expect(explorer.locator('[data-testid="mapping"][data-origin="analyst"]')).toHaveCount(mappings.length - official);
    await page.getByTestId("expand-all").click();
    const first = page.getByTestId("mapping").first();
    await expect(first).toBeVisible();
    await expect(first.getByTestId("mapping-facts")).toContainText(/Origin: (official|analyst)/);
    await expectAccessible(page);
  });

  test("links between frameworks show on both ends", async ({ page }) => {
    const link = crosswalk.requirement_links[0];
    test.skip(!link, "no requirement links in this dataset");
    const outgoing = crosswalk.requirement_links.filter((l) => l.framework_id === link.framework_id);
    const incomingToSource = crosswalk.requirement_links.filter((l) => l.target_framework_id === link.framework_id);
    await page.goto(`/frameworks/${link.framework_id}/`);
    await hydrated(page);
    // Links out of a framework show once the reader turns them on; links in sit in their own section.
    await expect(page.getByTestId("requirement-link")).toHaveCount(incomingToSource.length);
    await page.getByLabel("Show links to other frameworks").check();
    await expect(page.getByTestId("requirement-link")).toHaveCount(outgoing.length + incomingToSource.length);
    await expect(page.getByTestId("requirement-link").first()).toContainText(/Origin: (official|analyst)/);
    await expect(page.getByTestId("link-note")).toHaveCount(
      [...outgoing, ...incomingToSource].filter((l) => l.note).length,
    );
    // Links that the source makes to a whole section or framework say so.
    await expect(page.getByTestId("link-scope")).toHaveCount(
      [...outgoing, ...incomingToSource].filter((l) => l.target_scope !== "requirement").length,
    );

    const targetIsFramework = crosswalk.frameworks.some((f) => f.id === link.target_framework_id);
    test.skip(!targetIsFramework, "the link target is not a framework in this dataset");
    const incoming = crosswalk.requirement_links.filter((l) => l.target_framework_id === link.target_framework_id);
    await page.goto(`/frameworks/${link.target_framework_id}/`);
    await expect(page.getByTestId("incoming-links").getByTestId("requirement-link")).toHaveCount(incoming.length);
    await expect(page.getByTestId("incoming-links")).toContainText(link.target_ref);
    await expectPageBasics(page);
    await expectAccessible(page);
  });

  test("ids-and-titles-only frameworks carry the content policy note", async ({ page }) => {
    const fw = crosswalk.frameworks.find((f) => f.content_policy === "ids-and-titles-only");
    test.skip(!fw, "no ids-and-titles-only framework in this dataset");
    await page.goto(`/frameworks/${fw!.id}/`);
    await expect(page.getByTestId("content-policy-note")).toContainText("Identifiers and titles only");
  });
});

test.describe("matrix", () => {
  test("shows controls by frameworks with coverage percentages", async ({ page }) => {
    await page.goto("/matrix/");
    await hydrated(page, { query: true });
    await expectPageBasics(page);

    const summaryRows = page.getByTestId("coverage-summary").locator("tbody tr");
    await expect(summaryRows).toHaveCount(crosswalk.frameworks.length);
    await expect(summaryRows.first()).toContainText("%");

    // The grid is the default on wide screens; on narrow screens the list is. The layout buttons sit in the Filters drawer.
    await page.getByTestId("filter-drawer-toggle").click();
    await page.getByRole("button", { name: "Grid" }).click();
    const table = page.getByTestId("matrix-table");
    await expect(table).toBeVisible();
    await expect(table.locator("caption")).toHaveCount(1);
    await expect(table.locator("thead th[data-framework-id]")).toHaveCount(crosswalk.frameworks.length);
    await expect(table.locator("tbody tr[data-control-id]")).toHaveCount(crosswalk.controls.length);
    await expect(table.locator('tbody th[scope="rowgroup"]')).toHaveCount(
      new Set(crosswalk.controls.map((c) => c.domain)).size,
    );
    await expect(page.getByTestId("matrix-scroll")).toHaveAttribute("tabindex", "0");

    // Every mapped cell has a text label and an accessible name, not just a colour.
    const cells = table.locator("td[data-level] a");
    const pairs = new Set(crosswalk.mappings.map((m) => `${m.framework_id}|${m.control_id}`));
    await expect(cells).toHaveCount(pairs.size);
    if (pairs.size > 0) {
      await expect(cells.first()).toHaveAttribute("aria-label", /^(Full|Partial|Related only): /);
      await expect(cells.first()).toHaveText(/Full|Partial|Related/);
    }
    await expectPageBasics(page);
    await expectAccessible(page);

    await page.getByRole("button", { name: "List" }).click();
    await expect(page.getByTestId("matrix-list").locator("li[data-control-id]")).toHaveCount(crosswalk.controls.length);
    await expectPageBasics(page);
    await expectAccessible(page);
  });

  test("the list view groups controls into domains that open and close", async ({ page }) => {
    await page.goto("/matrix/?view=list");
    await hydrated(page, { query: true });
    const list = page.getByTestId("matrix-list");
    // Domains are sections; each control inside is a row of its own.
    const domains = list.locator('details[data-expandable="section"]');
    const openDomains = list.locator('details[data-expandable="section"][open]');
    await expect(domains).toHaveCount(crosswalk.domains.length);
    const toggle = page.getByTestId("matrix-list-toggle-all");
    // Wide screens start with every domain open; a phone starts with only the first open, so rows still show.
    await expect(domains.first()).toHaveAttribute("open", "");
    if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
    await expect(openDomains).toHaveCount(crosswalk.domains.length);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect(openDomains).toHaveCount(0);
    await domains.first().locator("summary").first().click();
    await expect(openDomains).toHaveCount(1);
    await expect(domains.first().locator("li[data-control-id]").first()).toBeVisible();
    await expectAccessible(page);
  });

  test("a cell leads to the control detail", async ({ page }) => {
    test.skip(crosswalk.mappings.length === 0, "no mappings in this dataset");
    await page.goto("/matrix/?view=grid");
    await hydrated(page, { query: true });
    const cell = page.getByTestId("matrix-table").locator("td[data-level] a").first();
    await cell.click();
    await expect(page).toHaveURL(/\/controls\/CC-[A-Z]+-\d+\/#fw-/);
    // The framework row named in the address opens, even when the page starts with rows closed.
    const hash = new URL(page.url()).hash;
    await expect(page.locator(hash)).toHaveAttribute("open", "");
    await expect(page.locator(hash).getByTestId("mapping").first()).toBeVisible();
  });

  test("the Singapore core 5 toggle, the domain filter, and the stage filter narrow the matrix", async ({ page }) => {
    await page.goto("/matrix/?view=grid");
    await hydrated(page, { query: true });
    const table = page.getByTestId("matrix-table");
    const columns = table.locator("thead th[data-framework-id]");
    const rows = table.locator("tbody tr[data-control-id]");
    // Stage chips (and, on a phone, the Singapore core 5 toggle) sit in the Filters drawer.
    await page.getByTestId("filter-drawer-toggle").click();
    if (lensFrameworks.length > 0) {
      await page.getByTestId("fsi-lens-toggle").click();
      await expect(page).toHaveURL(/[?&]lens=fsi/);
      await expect(columns).toHaveCount(lensFrameworks.length);
      await page.getByTestId("fsi-lens-toggle").click();
      await expect(columns).toHaveCount(crosswalk.frameworks.length);
    }
    const domain = crosswalk.domains.find((d) => crosswalk.controls.some((c) => c.domain === d.id))!;
    await page.getByLabel("Domain").selectOption(domain.id);
    await expect(rows).toHaveCount(crosswalk.controls.filter((c) => c.domain === domain.id).length);
    await expect(page).toHaveURL(new RegExp(`[?&]domain=${domain.id}`));
    await page.getByLabel("Domain").selectOption("");
    await expect(rows).toHaveCount(crosswalk.controls.length);

    const stage = crosswalk.lifecycle_stages.find((s) => crosswalk.controls.some((c) => c.lifecycle_stages?.includes(s.id)));
    if (stage) {
      const filter = page.getByTestId("stage-filter");
      await filter.locator(`button[data-stage="${stage.id}"]`).click();
      await expect(filter.locator(`button[data-stage="${stage.id}"]`)).toHaveAttribute("aria-pressed", "true");
      await expect(page).toHaveURL(new RegExp(`[?&]stage=${stage.id}`));
      await expect(rows).toHaveCount(crosswalk.controls.filter((c) => c.lifecycle_stages?.includes(stage.id)).length);
    } else {
      await expect(page.getByTestId("stage-filter")).toHaveCount(crosswalk.lifecycle_stages.length > 0 ? 1 : 0);
    }
  });
});

test.describe("gap analysis", () => {
  test("produces results after selecting two frameworks, and keeps them in the address", async ({ page }) => {
    test.skip(crosswalk.frameworks.length < 2, "needs two frameworks");
    const { baseline, target } = gapPair();
    const targetRequirements = crosswalk.requirements.filter((r) => r.framework_id === target.id).length;

    await page.goto("/gap/");
    await hydrated(page, { query: true });
    await expectPageBasics(page);
    await expect(page.getByTestId("gap-status")).toContainText("Choose a framework you already follow");
    await expect(page.getByTestId("gap-summary")).toHaveCount(0);
    await expectAccessible(page);

    await page.getByTestId("baseline-select").selectOption(baseline.id);
    await expect(page).toHaveURL(new RegExp(`baseline=${baseline.id}`));
    await page.getByTestId("target-select").selectOption(target.id);
    await expect(page).toHaveURL(new RegExp(`target=${target.id}`));
    await expect(page).toHaveURL(new RegExp(`baseline=${baseline.id}`));
    await expect(page.getByTestId("gap-summary")).toBeVisible();

    const count = async (status: string) => Number(await page.getByTestId(`gap-count-${status}`).textContent());
    const gap = await count("gap");
    const partly = await count("partly-covered");
    const covered = await count("covered");
    const notAssessed = await count("not-assessed");
    expect(gap + partly + covered + notAssessed).toBe(targetRequirements);

    // By default only the requirements that are not fully covered are listed.
    await expect(page.getByTestId("gap-result")).toHaveCount(gap + partly);
    await expect(page.getByTestId("gap-result-count")).toContainText(`Showing ${gap + partly} of`);
    // The checkbox state lives in the address, so it settles a moment after the click.
    const showAll = page.getByLabel("Show all requirements");
    await showAll.click();
    await expect(showAll).toBeChecked();
    await expect(page.getByTestId("gap-result")).toHaveCount(targetRequirements);
    await expect(page).toHaveURL(/show=all/);
    await expectPageBasics(page);
    await expectAccessible(page);

    // The address alone reproduces the result.
    const url = page.url();
    await page.goto("/");
    await page.goto(url);
    await hydrated(page, { query: true });
    await expect(page.getByTestId("baseline-select")).toHaveValue(baseline.id);
    await expect(page.getByTestId("target-select")).toHaveValue(target.id);
    await expect(page.getByTestId("gap-count-gap")).toHaveText(String(gap));
    await expect(page.getByTestId("gap-result")).toHaveCount(targetRequirements);

    // Swapping reverses the comparison.
    await page.getByRole("button", { name: "Swap" }).click();
    await expect(page.getByTestId("baseline-select")).toHaveValue(target.id);
    await expect(page.getByTestId("target-select")).toHaveValue(baseline.id);
  });

  test("the Singapore core 5 toggle limits the frameworks on offer", async ({ page }) => {
    test.skip(lensFrameworks.length === 0, "no framework is flagged for the Singapore core 5");
    await page.goto("/gap/?lens=fsi");
    await hydrated(page, { query: true });
    await expect(page.getByTestId("fsi-lens-toggle")).toHaveAttribute("aria-pressed", "true");
    // One placeholder option plus the lens frameworks.
    await expect(page.getByTestId("baseline-select").locator("option")).toHaveCount(lensFrameworks.length + 1);
    await page.getByTestId("fsi-lens-toggle").click();
    await expect(page.getByTestId("baseline-select").locator("option")).toHaveCount(crosswalk.frameworks.length + 1);
  });
});

test.describe("controls list", () => {
  test("lists every control by domain, with search", async ({ page }) => {
    await page.goto("/controls/");
    await hydrated(page, { query: true });
    await expectPageBasics(page);
    const rows = page.getByTestId("control");
    await expect(rows).toHaveCount(crosswalk.controls.length);
    for (const d of crosswalk.domains.filter((d) => crosswalk.controls.some((c) => c.domain === d.id))) {
      await expect(page.locator(`h2#domain-${d.id}`)).toHaveText(d.name);
    }
    await expectAccessible(page);

    const search = page.getByLabel("Search controls");
    await search.fill(sampleControl.id);
    await expect(rows).toHaveCount(1);
    await expect(page.getByTestId("control-count")).toContainText("Showing 1 of");
    await page.locator(`a[data-control-id="${sampleControl.id}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/controls/${sampleControl.id}/$`));
    await expect(page.locator("h1")).toHaveText(sampleControl.title);
  });

  test("the lifecycle stage filter narrows the controls and is linkable", async ({ page }) => {
    const stages = crosswalk.lifecycle_stages;
    test.skip(stages.length === 0, "no lifecycle stages in this dataset");
    const tagged = (id: string) => crosswalk.controls.filter((c) => c.lifecycle_stages?.includes(id));
    const stage = stages.find((s) => tagged(s.id).length > 0) ?? stages[0];
    const other = stages.find((s) => s.id !== stage.id);

    await page.goto("/controls/");
    await hydrated(page, { query: true });
    // The stage filter lives behind the Filters button.
    await page.getByTestId("filter-drawer-toggle").click();
    const filter = page.getByTestId("stage-filter");
    const rows = page.getByTestId("control");
    await expect(filter.locator('button[data-stage=""]')).toHaveAttribute("aria-pressed", "true");
    await expect(filter.locator("button")).toHaveCount(stages.length + 1);

    await filter.locator(`button[data-stage="${stage.id}"]`).click();
    await expect(filter.locator(`button[data-stage="${stage.id}"]`)).toHaveAttribute("aria-pressed", "true");
    await expect(filter.locator('button[data-stage=""]')).toHaveAttribute("aria-pressed", "false");
    await expect(page).toHaveURL(new RegExp(`[?&]stage=${stage.id}`));
    await expect(rows).toHaveCount(tagged(stage.id).length);
    // Controls that are not stage specific are hidden while a stage filter is active.
    await expect(page.locator('[data-testid="control"][data-stages=""]')).toHaveCount(0);
    await expectAccessible(page);

    if (other) {
      // Selecting a second stage widens the result to controls tagged with either.
      await filter.locator(`button[data-stage="${other.id}"]`).click();
      await expect(rows).toHaveCount(
        crosswalk.controls.filter((c) => c.lifecycle_stages?.some((s) => s === stage.id || s === other.id)).length,
      );
    }
    await filter.locator('button[data-stage=""]').click();
    await expect(rows).toHaveCount(crosswalk.controls.length);

    await page.goto(`/controls/?stage=${stage.id}`);
    await hydrated(page, { query: true });
    await expect(page.getByTestId("control")).toHaveCount(tagged(stage.id).length);
  });
});

test.describe("control detail", () => {
  test("shows the control and all of its mappings by framework", async ({ page }) => {
    const control = sampleControl;
    const mappings = crosswalk.mappings.filter((m) => m.control_id === control.id);
    const frameworkIds = new Set(mappings.map((m) => m.framework_id));
    await page.goto(`/controls/${control.id}/`);
    await hydrated(page);
    await expectPageBasics(page);
    await expect(page.locator("h1")).toHaveText(control.title);
    await expect(page.locator("main")).toContainText(control.id);
    await expect(page.locator("main")).toContainText(control.summary);
    await expect(page.getByTestId("evidence-examples").locator("li")).toHaveCount(control.evidence_examples.length);
    await expect(page.getByTestId("risk-tiers").locator("li")).toHaveCount(control.risk_tier_applicability.length);
    await expect(page.getByTestId("framework-group")).toHaveCount(frameworkIds.size);
    await expect(page.getByTestId("mapping")).toHaveCount(mappings.length);
    if (mappings.length > 0) {
      const first = page.getByTestId("mapping").first();
      await expect(first).toContainText("Rationale:");
      await expect(first).toContainText("Confidence:");
      await expect(first).toContainText("Review:");
      await expect(first).toContainText("Origin:");
      await expect(first.locator(`a[href^="https://"]`)).toHaveCount(1);

      // The page no longer offers a mapping origin filter; each mapping states its origin in its labels.
      await expect(page.getByTestId("origin-filter")).toHaveCount(0);
    }
    if (crosswalk.lifecycle_stages.length > 0) {
      const tags = control.lifecycle_stages ?? [];
      if (tags.length > 0) await expect(page.getByTestId("control-stages").locator("li")).toHaveCount(tags.length);
      else await expect(page.getByTestId("control-stages")).toContainText("Not stage specific");
    }
    await expectAccessible(page);
  });

  test("lists the risks a control mitigates", async ({ page }) => {
    const pair = allRisks.flatMap((r) => r.mitigating_controls.map((c) => ({ risk: r, control_id: c.control_id })))[0];
    test.skip(!pair, "no risk to control mappings in this dataset");
    const expected = allRisks.filter((r) => r.mitigating_controls.some((c) => c.control_id === pair.control_id));
    await page.goto(`/controls/${pair.control_id}/`);
    await expect(page.getByTestId("control-risk")).toHaveCount(expected.length);
    await expect(page.getByTestId("control-risks")).toContainText(pair.risk.title);
    await expectPageBasics(page);
    await expectAccessible(page);
  });

  test("a control without mappings still has a page", async ({ page }) => {
    const control = crosswalk.controls.find((c) => !crosswalk.mappings.some((m) => m.control_id === c.id));
    test.skip(!control, "every control has a mapping in this dataset");
    await page.goto(`/controls/${control!.id}/`);
    await expectPageBasics(page);
    await expect(page.getByTestId("mapping-summary")).toContainText("No framework requirement maps to this control");
    await expectAccessible(page);
  });

  test("disputed mappings are flagged", async ({ page }) => {
    const disputed = crosswalk.mappings.find((m) => m.review_status === "disputed");
    test.skip(!disputed, "no disputed mapping in this dataset");
    await page.goto(`/controls/${disputed!.control_id}/`);
    await hydrated(page);
    // The framework row flags the dispute at rest, and the mapping says so once the row is open.
    const row = page.locator(`[data-testid="framework-group"][data-framework-id="${disputed!.framework_id}"]`);
    await expect(row.locator("summary")).toContainText("Review: disputed");
    if ((await row.getAttribute("open")) === null) await row.locator("summary").click();
    await expect(page.getByTestId("mapping").filter({ hasText: "Review: disputed" }).first()).toBeVisible();
  });
});

test.describe("risk taxonomy", () => {
  test("lists risks by dimension with their mitigating controls", async ({ page }) => {
    await page.goto("/risks/");
    await hydrated(page, { query: true });
    await expectPageBasics(page);
    await expect(page.locator("h1")).toHaveText("AI risks");

    if (crosswalk.risk_taxonomies.length === 0) {
      await expect(page.getByTestId("no-taxonomies")).toBeVisible();
      await expectAccessible(page);
      return;
    }
    await expect(page.getByTestId("taxonomy")).toHaveCount(crosswalk.risk_taxonomies.length);
    await expect(page.getByTestId("risk")).toHaveCount(allRisks.length);
    await expect(page.getByTestId("risk-control")).toHaveCount(
      allRisks.reduce((n, r) => n + r.mitigating_controls.length, 0),
    );
    await expect(page.locator('[data-testid="risk"][data-top="true"]').getByTestId("top-risk-badge")).toHaveCount(
      allRisks.filter((r) => r.abs_top_risk).length,
    );
    await expect(page.getByTestId("top-risk-note")).toHaveCount(allRisks.filter((r) => r.abs_top_risk_note).length);
    await expect(page.getByTestId("discrepancies")).toHaveCount(
      crosswalk.risk_taxonomies.filter((t) => t.discrepancies.length > 0).length,
    );
    const withDiscrepancy = crosswalk.risk_taxonomies.find((t) => t.discrepancies.length > 0);
    if (withDiscrepancy) {
      await expect(page.getByTestId("discrepancies").first()).toContainText("Source discrepancies");
      await expect(page.getByTestId("discrepancies").first()).toContainText(withDiscrepancy.discrepancies[0].topic);
    }
    await expectAccessible(page);
  });

  test("filters by top risk, dimension, and lifecycle stage", async ({ page }) => {
    test.skip(allRisks.length === 0, "no risks in this dataset");
    await page.goto("/risks/");
    await hydrated(page, { query: true });
    const risks = page.getByTestId("risk");

    const top = page.getByLabel("ABS top risks only");
    // The checkbox state lives in the address, so it settles a moment after the click.
    await top.click();
    await expect(top).toBeChecked();
    await expect(page).toHaveURL(/[?&]top=1/);
    await expect(risks).toHaveCount(allRisks.filter((r) => r.abs_top_risk).length);
    await expect(page.locator('[data-testid="risk"][data-top="false"]')).toHaveCount(0);
    await expect(page.getByTestId("risk-count")).toContainText(`Showing ${allRisks.filter((r) => r.abs_top_risk).length} of`);
    await top.click();
    await expect(top).not.toBeChecked();
    await expect(risks).toHaveCount(allRisks.length);

    const dimension = allRisks[0].dimension;
    await page.getByLabel("Risk dimension").selectOption(dimension);
    await expect(page).toHaveURL(new RegExp(`[?&]dimension=${dimension}`));
    await expect(risks).toHaveCount(allRisks.filter((r) => r.dimension === dimension).length);
    await page.getByLabel("Risk dimension").selectOption("");
    await expect(risks).toHaveCount(allRisks.length);

    const stage = crosswalk.lifecycle_stages.find((s) => allRisks.some((r) => r.lifecycle_stages.includes(s.id)));
    if (stage) {
      await page.getByTestId("filter-drawer-toggle").click();
      await page.getByTestId("stage-filter").locator(`button[data-stage="${stage.id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`[?&]stage=${stage.id}`));
      await expect(risks).toHaveCount(allRisks.filter((r) => r.lifecycle_stages.includes(stage.id)).length);
      await expectPageBasics(page);
      await expectAccessible(page);
    }
  });
});

test.describe("downloads", () => {
  test("every download link resolves", async ({ page, request }) => {
    await page.goto("/downloads/");
    await expectPageBasics(page);
    const links = page.getByTestId("download-link");
    await expect(links).toHaveCount(DOWNLOADS.length);
    const hrefs = await links.evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
    expect([...hrefs].sort()).toEqual(DOWNLOADS.map((f) => `/data/${f}`));
    for (const href of hrefs) {
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
      expect((await response.body()).length, href).toBeGreaterThan(20);
    }
    const mappingsCsv = await (await request.get("/data/mappings.csv")).text();
    expect(mappingsCsv.split("\n")[0]).toMatch(/^framework_id,[a-z_,]+,mapping_origin$/);
    expect(mappingsCsv.trimEnd().split("\n").length).toBeGreaterThanOrEqual(1 + crosswalk.mappings.length);
    const json = (await (await request.get("/data/crosswalk.json")).json()) as { mappings: unknown[] };
    expect(json.mappings).toHaveLength(crosswalk.mappings.length);
    await expect(page.getByTestId("sql-example")).toContainText("SELECT");
    await expect(page.locator("main")).toContainText("BigQuery");
    await expectAccessible(page);
  });
});

test.describe("methodology", () => {
  test("explains the method, the labels, the limitations, and the disclaimer", async ({ page }) => {
    await page.goto("/methodology/");
    await expectPageBasics(page);
    for (const id of [
      "how",
      "relationships",
      "confidence",
      "origin",
      "verification",
      "review",
      "coverage",
      "gap-analysis",
      "lifecycle",
      "risk-taxonomy",
      "copyright",
      "limitations",
      "disclaimer",
    ]) {
      // Visible sections keep their h2 id; label definitions and process detail are collapsed sections with the id.
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
    await expect(page.getByTestId("disclaimer")).toContainText("not legal");
    await expect(page.locator("main")).toContainText("review/disputed.md");
    if (crosswalk.lifecycle_stages.length > 0) {
      await expect(page.getByTestId("lifecycle-stages").locator("li")).toHaveCount(crosswalk.lifecycle_stages.length);
    }
    await expectAccessible(page);
  });
});

test.describe("copy rules", () => {
  const paths = ["/", "/frameworks/", "/matrix/", "/gap/", "/controls/", "/risks/", "/downloads/", "/methodology/", "/search/", "/search/?q=fairness"];
  test("no em dashes in the interface", async ({ page }) => {
    for (const path of paths) {
      await page.goto(path);
      expect(await page.locator("body").innerText(), path).not.toContain("\u2014");
    }
  });
});
