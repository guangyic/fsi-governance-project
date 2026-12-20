import { expect, test, type Page } from "@playwright/test";
import { anchorId, coverageCell, groupRequirementsBySection } from "../lib/crosswalk";
import { crosswalk, expectAccessible, expectPageBasics, hydrated } from "./helpers";

// The frameworks list and framework pages after the restructure: an accordion of sections, compact
// requirement rows that open on click, exception-only badges, search that reaches collapsed text,
// a toggle for links to other frameworks, and deep links that open a collapsed requirement.

const requirementsOf = (id: string) => crosswalk.requirements.filter((r) => r.framework_id === id);
const mappingsOf = (requirementId: string) => crosswalk.mappings.filter((m) => m.requirement_id === requirementId);
const sectionsOf = (id: string) => groupRequirementsBySection(requirementsOf(id));

/** The largest framework (accordion: first section open) and a small one (every section open). */
const large = [...crosswalk.frameworks].sort((a, b) => b.requirement_count - a.requirement_count)[0];
const small = crosswalk.frameworks.find((f) => f.requirement_count > 0 && f.requirement_count <= 25 && sectionsOf(f.id).length > 1)
  ?? crosswalk.frameworks.find((f) => f.requirement_count > 0 && f.requirement_count <= 25);
const mindforge = crosswalk.frameworks.find((f) => f.id === "mas-mindforge");

/** True when a requirement shows a list-level exception (spec rule 4). */
function hasException(r: (typeof crosswalk.requirements)[number]) {
  const ms = mappingsOf(r.id);
  return (
    ms.length === 0 ||
    ms.some((m) => m.confidence === "low" || m.review_status === "disputed") ||
    r.verification === "secondary" ||
    r.verification === "unverified"
  );
}

async function openState(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((els) => els.map((el) => (el as HTMLDetailsElement).open));
}

test.describe("frameworks list", () => {
  test("rows show the marker, counts, and coverage, without default badges or a help panel", async ({ page }) => {
    await page.goto("/frameworks/");
    await hydrated(page, { query: true });
    await expectPageBasics(page);
    const list = page.getByTestId("framework-list");
    await expect(page.getByTestId("page-help")).toHaveCount(0);
    // "Final" and the retrieval date are defaults: they are not shown at list level.
    const finals = crosswalk.frameworks.filter((f) => f.status === "final").length;
    if (finals === crosswalk.frameworks.length) await expect(list).not.toContainText("Final");
    await expect(list).not.toContainText("retrieved");
    for (const f of crosswalk.frameworks) {
      const row = page.locator(`[data-framework-id="${f.id}"]`);
      await expect(row).toContainText(f.short_name);
      await expect(row).toContainText(`${f.requirement_count} requirement`);
      await expect(row).toContainText("% coverage");
      if (f.fsi_lens) await expect(row).toContainText("Singapore core 5");
      else await expect(row).not.toContainText("Singapore core 5");
    }
    await expectAccessible(page);
  });
});

test.describe("framework page", () => {
  test("masthead keeps the official source and retrieval date visible, and folds the rest away", async ({ page }) => {
    const fw = large;
    await page.goto(`/frameworks/${fw.id}/`);
    await hydrated(page);
    const source = page.getByTestId("framework-source");
    await expect(source.locator(`a[href="${fw.source_url}"]`)).toBeVisible();
    await expect(source.locator(`time[datetime="${fw.retrieved_on}"]`)).toBeVisible();
    await expect(page.getByTestId("compare-framework")).toHaveAttribute("href", `/gap/?baseline=${fw.id}`);
    // Metadata sits in one closed disclosure; the source line links to it and opens it.
    const meta = page.getByTestId("framework-meta");
    await expect(meta).toBeHidden();
    await source.getByRole("link", { name: "Version, status, and sources" }).click();
    await expect(meta).toBeVisible();
    await expect(meta).toContainText(fw.version);
    // One select replaces the row of framework links.
    const other = crosswalk.frameworks.find((f) => f.id !== fw.id)!;
    await page.getByLabel("Switch framework").selectOption(other.id);
    await expect(page).toHaveURL(new RegExp(`/frameworks/${other.id}/$`));
    await expect(page.locator("h1")).toHaveText(other.name);
  });

  test("a framework with more than 25 requirements opens only its first section", async ({ page }) => {
    test.skip(large.requirement_count <= 25 || sectionsOf(large.id).length < 2, "no large framework with sections");
    await page.goto(`/frameworks/${large.id}/`);
    await hydrated(page);
    const sections = page.getByTestId("requirement-section");
    await expect(sections).toHaveCount(sectionsOf(large.id).length);
    const open = await openState(page, '[data-testid="requirement-section"]');
    expect(open[0]).toBe(true);
    expect(open.slice(1).every((o) => !o)).toBe(true);
    // Rows start closed, and every requirement is still in the page.
    await expect(page.getByTestId("requirement")).toHaveCount(large.requirement_count);
    expect((await openState(page, '[data-testid="requirement"]')).every((o) => !o)).toBe(true);
    // A section summary shows its name and count.
    const first = sectionsOf(large.id)[0];
    await expect(sections.first().locator("> summary")).toContainText(first.section);
    await expect(sections.first().locator("> summary")).toContainText(String(first.requirements.length));
  });

  test("a framework with 25 requirements or fewer opens every section", async ({ page }) => {
    test.skip(!small, "no small framework");
    await page.goto(`/frameworks/${small!.id}/`);
    await hydrated(page);
    const open = await openState(page, '[data-testid="requirement-section"]');
    expect(open.length).toBe(sectionsOf(small!.id).length);
    expect(open.every(Boolean)).toBe(true);
  });

  test("Expand all opens every section and row, and Collapse all closes them again", async ({ page }) => {
    await page.goto(`/frameworks/${large.id}/`);
    await hydrated(page);
    const button = page.getByTestId("expand-all");
    await expect(button).toHaveText("Expand all");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(button).toHaveText("Collapse all");
    expect((await openState(page, "#requirements-list details")).every(Boolean)).toBe(true);
    const firstMapping = page.getByTestId("mapping").first();
    await expect(firstMapping).toBeVisible();
    await expect(firstMapping).toContainText("Rationale:");
    await expect(firstMapping.getByTestId("mapping-facts")).toContainText(/Type: \w+/);
    await expect(firstMapping.getByTestId("mapping-facts")).toContainText(/Review: /);
    await button.click();
    expect((await openState(page, "#requirements-list details")).every((o) => !o)).toBe(true);
  });

  test("search finds text inside collapsed rows and marks them, and the first click opens the row", async ({ page }) => {
    // A word from a rationale of a requirement in a closed section, absent from the row's at-rest text.
    const sections = sectionsOf(large.id);
    test.skip(sections.length < 2, "needs a closed section");
    let target: { id: string; word: string } | undefined;
    for (const r of sections.slice(1).flatMap((s) => s.requirements)) {
      const atRest = [r.ref, r.title, r.section, ...mappingsOf(r.id).flatMap((m) => [m.control_id])].join(" ").toLowerCase();
      const word = mappingsOf(r.id)
        .flatMap((m) => m.rationale.split(/[^A-Za-z]+/))
        .find((w) => w.length >= 9 && !atRest.includes(w.toLowerCase()) && !crosswalk.controls.some((c) => c.title.toLowerCase().includes(w.toLowerCase())));
      if (word) {
        target = { id: r.id, word };
        break;
      }
    }
    test.skip(!target, "no suitable word");
    await page.goto(`/frameworks/${large.id}/`);
    await hydrated(page);
    const row = page.locator(`#${anchorId("req", target!.id)}`);
    await expect(row).toBeHidden();
    await page.getByLabel("Search requirements").fill(target!.word);
    await expect(row).toBeVisible();
    // The row stays closed and says where the match is, so selecting it opens it rather than closing it.
    await expect(row).not.toHaveAttribute("open", "");
    await expect(row.locator("> summary").getByTestId("match-hint")).toHaveText(/Match in details/);
    // A row whose match is in its at-rest text has no hint.
    const hinted = await page.locator('[data-testid="requirement"]:visible').evaluateAll((els) =>
      els.filter((el) => el.querySelector(':scope > summary [data-testid="match-hint"]')).length,
    );
    expect(hinted).toBeGreaterThan(0);
    await row.locator("> summary").click();
    await expect(row).toHaveAttribute("open", "");
    await expect(row.getByText(target!.word, { exact: false }).first()).toBeVisible();
    await expect(page.getByTestId("requirement-count")).toContainText(`of ${large.requirement_count}`);
    await expectAccessible(page);
    // Clearing the search restores the default view.
    await page.getByLabel("Search requirements").fill("");
    await expect(page.getByTestId("requirement")).toHaveCount(large.requirement_count);
    await expect(row).toBeHidden();
  });

  test("search treats hyphens as spaces", async ({ page }) => {
    test.skip(!mindforge, "MindForge is not in this dataset");
    await page.goto(`/frameworks/${mindforge!.id}/`);
    await hydrated(page);
    const filter = page.getByLabel("Search requirements");
    await filter.fill("third-party");
    const hyphen = await page.getByTestId("requirement").count();
    await filter.fill("third party");
    await expect(page.getByTestId("requirement")).toHaveCount(hyphen);
    expect(hyphen).toBeGreaterThan(0);
  });

  test("links to other frameworks appear only with the toggle on", async ({ page }) => {
    const withLinks = crosswalk.frameworks.find((f) => crosswalk.requirement_links.some((l) => l.framework_id === f.id));
    test.skip(!withLinks, "no framework links out");
    const outgoing = crosswalk.requirement_links.filter((l) => l.framework_id === withLinks!.id);
    const incoming = crosswalk.requirement_links.filter((l) => l.target_framework_id === withLinks!.id);
    await page.goto(`/frameworks/${withLinks!.id}/`);
    await hydrated(page);
    const toggle = page.getByLabel("Show links to other frameworks");
    await expect(toggle).not.toBeChecked();
    await expect(page.getByTestId("cross-references")).toHaveCount(0);
    await expect(page.getByTestId("requirement-link")).toHaveCount(incoming.length);
    await toggle.check();
    await expect(page.getByTestId("cross-references")).toHaveCount(new Set(outgoing.map((l) => l.requirement_id)).size);
    await expect(page.getByTestId("requirement-link")).toHaveCount(outgoing.length + incoming.length);
    // The count line reads "n links to other frameworks".
    const r = outgoing[0].requirement_id;
    const n = outgoing.filter((l) => l.requirement_id === r).length;
    await page.locator(`#${anchorId("req", r)} > summary`).click();
    await expect(page.locator(`#${anchorId("req", r)}`).getByTestId("cross-references")).toContainText(
      n === 1 ? "1 link to another framework" : `${n} links to other frameworks`,
    );
    await toggle.uncheck();
    await expect(page.getByTestId("cross-references")).toHaveCount(0);
  });

  test("a deep link opens a requirement in a closed section", async ({ page }) => {
    const sections = sectionsOf(large.id);
    const last = sections[sections.length - 1].requirements.at(-1)!;
    await page.goto(`/frameworks/${large.id}/#${anchorId("req", last.id)}`);
    await hydrated(page);
    const row = page.locator(`#${anchorId("req", last.id)}`);
    await expect(row).toHaveAttribute("open", "");
    await expect(row.locator("> summary")).toBeInViewport();
    await expect(row.locator(`a[href="/controls/${mappingsOf(last.id)[0]?.control_id}/"]`).first()).toBeVisible();
  });

  test("a link from a control page opens the requirement it names", async ({ page }) => {
    // A requirement in a section that starts closed, reached from its control's page.
    const sections = sectionsOf(large.id);
    const r = sections.slice(1).flatMap((s) => s.requirements).find((x) => mappingsOf(x.id).length > 0);
    test.skip(!r, "no mapped requirement in a closed section");
    const controlId = mappingsOf(r!.id)[0].control_id;
    await page.goto(`/controls/${controlId}/`);
    await hydrated(page);
    const href = `/frameworks/${large.id}/#${anchorId("req", r!.id)}`;
    const link = page.locator(`a[href="${href}"]`).first();
    await expect(link).toHaveCount(1);
    // Follow it as a reader would: client-side navigation through the Next.js link.
    await link.evaluate((a) => (a as HTMLAnchorElement).click());
    await expect(page).toHaveURL(new RegExp(`${href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    const row = page.locator(`#${anchorId("req", r!.id)}`);
    await expect(row).toHaveAttribute("open", "");
    await expect(row.locator("> summary")).toBeInViewport();
  });

  test("badges at rest show only exceptions", async ({ page }) => {
    for (const fw of [large, ...crosswalk.frameworks.filter((f) => f.id === "iso-42001")]) {
      await page.goto(`/frameworks/${fw.id}/`);
      await hydrated(page);
      const summaries = page.locator('[data-testid="requirement"] > summary');
      const text = (await summaries.allTextContents()).join("\n");
      for (const banned of ["Review: agreed", "Origin:", "Verified: primary", "Final", "Confidence: medium", "Confidence: high", "retrieved"]) {
        expect(text, `${fw.id} shows "${banned}" at rest`).not.toContain(banned);
      }
      const expected = requirementsOf(fw.id).filter(hasException).length;
      await expect(page.locator('[data-testid="requirement"] > summary [data-testid="exception-badges"]')).toHaveCount(expected);
      // Each mapped control appears at rest as plain text with its coverage level.
      const r = requirementsOf(fw.id).find((x) => mappingsOf(x.id).length > 0)!;
      const chips = page.locator(`#${anchorId("req", r.id)} > summary [data-testid="control-chips"] > li`);
      await expect(chips).toHaveCount(mappingsOf(r.id).length);
      const m = mappingsOf(r.id)[0];
      const level = { full: "Full", partial: "Partial", related: "Related only", none: "No mapping" }[coverageCell([m]).level];
      await expect(chips.first()).toContainText(m.control_id);
      await expect(chips.first()).toContainText(level);
      // No links or buttons inside a row summary (spec section 8).
      await expect(page.locator('[data-testid="requirement"] > summary').locator("a, button")).toHaveCount(0);
    }
  });

  test("ids-and-titles-only frameworks show only ids, titles, and the project's summaries", async ({ page }) => {
    const fw = crosswalk.frameworks.find((f) => f.content_policy === "ids-and-titles-only");
    test.skip(!fw, "no ids-and-titles-only framework");
    await page.goto(`/frameworks/${fw!.id}/`);
    await hydrated(page);
    await expect(page.getByTestId("content-policy-note")).toBeVisible();
    await expect(page.getByTestId("content-policy-note")).toContainText("Identifiers and titles only");
    // The page holds the dataset's fields and nothing more: each row's body is the stored summary.
    const r = requirementsOf(fw!.id)[0];
    await page.locator(`#${anchorId("req", r.id)} > summary`).click();
    await expect(page.locator(`#${anchorId("req", r.id)}`)).toContainText(r.summary);
  });

  test("is accessible with rows closed and with every row and link open", async ({ page }) => {
    await page.goto(`/frameworks/${large.id}/`);
    await hydrated(page);
    await expectPageBasics(page);
    await expectAccessible(page);
    const toggle = page.getByLabel("Show links to other frameworks");
    if (await toggle.count()) await toggle.check();
    await page.getByTestId("expand-all").click();
    await page.locator("details:not([open])").evaluateAll((els) => els.forEach((el) => ((el as HTMLDetailsElement).open = true)));
    await expectAccessible(page);
  });
});

test.describe("framework page size", () => {
  const cases = [
    { fw: mindforge ?? large, desktopScreens: 9, words: 2500 },
    { fw: crosswalk.frameworks.find((f) => f.id === "owasp-llm-top10") ?? small ?? large, desktopScreens: 5, words: 2500 },
  ];
  for (const { fw, desktopScreens, words } of cases) {
    test(`${fw.id} fits its height and shows a requirement early`, async ({ page }) => {
      // Desktop: 1440x900. The page stays under the ceiling and the first two rows sit in the first screen.
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`/frameworks/${fw.id}/`);
      await hydrated(page);
      const desktop = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[data-testid="requirement"]')].filter((el) => el.getBoundingClientRect().height > 0);
        const text = document.querySelector("main")?.innerText ?? "";
        return {
          height: document.documentElement.scrollHeight,
          first: rows[0]?.getBoundingClientRect().top ?? Infinity,
          secondBottom: rows[1]?.querySelector("summary")?.getBoundingClientRect().bottom ?? Infinity,
          words: text.split(/\s+/).filter(Boolean).length,
        };
      });
      expect(desktop.height / 900, "screens at 1440x900").toBeLessThanOrEqual(desktopScreens);
      expect(desktop.first, "first row top at 1440").toBeLessThan(900);
      expect(desktop.secondBottom, "second row bottom at 1440").toBeLessThanOrEqual(900);
      expect(desktop.words, "visible words").toBeLessThan(words);

      // Phone: 390x844. The first row starts within 1.5 screens.
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload();
      await hydrated(page);
      const firstTop = await page.evaluate(() => {
        const row = [...document.querySelectorAll('[data-testid="requirement"]')].find((el) => el.getBoundingClientRect().height > 0);
        return row ? row.getBoundingClientRect().top + window.scrollY : Infinity;
      });
      expect(firstTop / 844, "first row at 390x844, in screens").toBeLessThanOrEqual(1.5);
    });
  }
});
