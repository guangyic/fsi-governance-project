import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { parse } from "yaml";
import { CSV_FILES, JSON_KEYS, MULTI_SEPARATOR } from "../components/reference/dictionary";
import { REPO_URL } from "../lib/site";
import { crosswalk, expectAccessible, expectNoHorizontalOverflow, expectPageBasics } from "./helpers";

// The reference pages: /downloads/ and /methodology/. Like the smoke tests, every figure is checked
// against the files in the repository, not against numbers written into the test.

/** RFC 4180 CSV, as written by lib/build-crosswalk.ts. Empty fields become null. */
function parseCsv(text: string): Record<string, string | null>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] === "" ? null : r[i]])));
}

const csv = (name: string) => readFileSync(join(process.cwd(), "dist", name), "utf8");
const header = (name: string) => csv(name).split("\n")[0].split(",");

/** Opens every collapsed block on the page, so that its content can be read and scanned. */
async function openAllDetails(page: Page) {
  await page.locator("main details").evaluateAll((els) => els.forEach((el) => el.setAttribute("open", "")));
}

/**
 * The top-level sections of the content column, in order: visible sections (an h2 with the id) and
 * collapsed sections (a Disclosure whose <details> carries the id and whose summary holds the h2).
 */
async function sectionIds(page: Page) {
  return page
    .locator("main section > h2[id], main details[id]:has(> summary h2), main p[id]")
    .evaluateAll((els) => els.map((el) => el.id));
}

/** The targets of the "On this page" links, in order. */
async function railTargets(page: Page) {
  return page
    .getByRole("navigation", { name: "On this page" })
    .locator("a")
    .evaluateAll((els) => els.map((el) => (el.getAttribute("href") ?? "").replace(/^#/, "")));
}

test.describe("downloads reference", () => {
  test("has a summary, a rail that matches its sections, and no sideways scroll", async ({ page }) => {
    await page.goto("/downloads/");
    await expectPageBasics(page);
    await expect(page.getByTestId("in-short")).toBeVisible();
    const ids = await sectionIds(page);
    expect(ids).toEqual(["in-short", "files", "keys", "dictionary", "bigquery", "sheets", "schema", "changes", "licence"]);
    expect(await railTargets(page)).toEqual(ids);
    // Files and licence are visible; the reference detail is collapsed until opened.
    for (const id of ["keys", "dictionary", "bigquery", "sheets", "schema", "changes"]) {
      await expect(page.locator(`details#${id}`), id).not.toHaveAttribute("open", "");
    }
    await openAllDetails(page);
    await expectNoHorizontalOverflow(page);
  });

  test("the data dictionary describes every column of every file, in order", async ({ page }) => {
    await page.goto("/downloads/");
    await page.locator("details#dictionary > summary").click();
    for (const f of CSV_FILES) {
      const block = page.getByTestId(`dictionary-${f.table}`);
      await block.locator("summary").click();
      const columns = await block.locator("tbody th[scope=row]").allInnerTexts();
      expect(columns, f.name).toEqual(header(f.name));
      // The schema line for the bq tool is "column:TYPE,column:TYPE", in column order.
      const schema = await block.locator("pre").innerText();
      expect(schema.trim().split(",").map((s) => s.split(":")[0]), f.name).toEqual(header(f.name));
    }
    const json = page.getByTestId("dictionary-json");
    await json.locator("summary").click();
    const keys = await json.locator("tbody th[scope=row]").allInnerTexts();
    expect(keys.sort()).toEqual(Object.keys(crosswalk).sort());
    expect(Object.keys(JSON_KEYS).sort()).toEqual(Object.keys(crosswalk).sort());
  });

  test("the keys it documents identify each row, and every join resolves", () => {
    const tables = new Map(CSV_FILES.map((f) => [f.table, parseCsv(csv(f.name))]));
    for (const f of CSV_FILES) {
      const rows = tables.get(f.table)!;
      const keys = rows.map((r) => f.key.map((k) => r[k] ?? "").join("\u0000"));
      expect(new Set(keys).size, `${f.name} key ${f.key.join(" + ")}`).toBe(rows.length);
      for (const column of f.columns) {
        const doc = f.docs[column];
        if (!doc.joins) continue;
        const [table, target] = doc.joins.split(".");
        const known = new Set((tables.get(table) ?? []).map((r) => r[target]));
        expect(known.size, `${doc.joins} exists`).toBeGreaterThan(0);
        for (const r of rows) {
          const value = r[column];
          if (value === null) continue;
          for (const v of doc.multi ? value.split(MULTI_SEPARATOR) : [value]) {
            expect(known.has(v), `${f.name}.${column} = ${v} joins to ${doc.joins}`).toBe(true);
          }
        }
      }
    }
  });

  test("the BigQuery examples use the published columns, and the expected result matches the data", async ({ page }) => {
    await page.goto("/downloads/");
    await page.locator("details#bigquery > summary").click();
    const load = await page.getByTestId("bq-load-example").innerText();
    expect(load).toContain("--skip_leading_rows=1");
    for (const c of header("mappings.csv")) expect(load).toContain(`${c}:`);

    const sql = await page.getByTestId("sql-example").innerText();
    const mappingColumns = new Set(header("mappings.csv"));
    for (const c of ["framework_id", "control_id", "relationship"]) expect(mappingColumns.has(c)).toBe(true);
    for (const c of ["framework_id", "control_id", "relationship"]) expect(sql).toContain(c);

    const join = await page.getByTestId("sql-join-example").innerText();
    expect(new Set(header("requirements.csv")).has("title")).toBe(true);
    expect(join).toContain("LEFT JOIN");

    // The expected result: one row per framework that has mappings, as the query groups by framework.
    const expected = page.getByTestId("sql-expected");
    await expected.locator("summary").click();
    const withMappings = new Set(crosswalk.mappings.map((m) => m.framework_id));
    await expect(expected.locator("tbody tr")).toHaveCount(withMappings.size);
    const values = Object.fromEntries(
      await expected.locator("tbody tr").evaluateAll((trs) =>
        trs.map((tr) => [tr.querySelector("th")?.textContent ?? "", [...tr.querySelectorAll("td")].map((td) => Number(td.textContent))]),
      ),
    ) as Record<string, number[]>;
    // Recompute one framework from the CSV, the way the SQL does.
    const fw = [...withMappings][0];
    const strength = new Map<string, number>();
    const value = (r: string) => (r === "equivalent" || r === "broader" ? 1 : r === "partial" || r === "narrower" ? 0.5 : 0);
    for (const m of parseCsv(csv("mappings.csv")).filter((m) => m.framework_id === fw)) {
      strength.set(m.control_id!, Math.max(strength.get(m.control_id!) ?? 0, value(m.relationship!)));
    }
    const s = [...strength.values()];
    const total = crosswalk.controls.length;
    expect(values[fw]).toEqual([
      s.filter((x) => x === 1).length,
      s.filter((x) => x === 0.5).length,
      Math.round((100 * s.filter((x) => x > 0).length) / total),
      Math.round((100 * s.reduce((a, b) => a + b, 0)) / total),
    ]);
  });

  test("states the schema version and lists every version in the changelog", async ({ page }) => {
    await page.goto("/downloads/");
    await page.locator("details#schema > summary").click();
    await page.locator("details#changes > summary").click();
    await expect(page.getByTestId("schema-version")).toHaveText(crosswalk.schema_version);
    const changelog = readFileSync(join(process.cwd(), "schema", "CHANGELOG.md"), "utf8");
    const versions = [...changelog.matchAll(/^##\s+(\d+\.\d+\.\d+)/gm)].map((m) => m[1]);
    expect(versions).toContain(crosswalk.schema_version);
    const listed = page.getByTestId("schema-versions").locator("> li h3");
    await expect(listed).toHaveCount(versions.length);
    for (const v of versions) await expect(page.getByTestId("schema-versions")).toContainText(v);
  });

  test("is accessible with every block open", async ({ page }) => {
    await page.goto("/downloads/");
    await openAllDetails(page);
    await expectAccessible(page);
  });
});

test.describe("methodology reference", () => {
  test("keeps its old anchors, adds the new sections, and its rail matches", async ({ page }) => {
    await page.goto("/methodology/");
    await expectPageBasics(page);
    await expect(page.getByTestId("in-short")).toBeVisible();
    const ids = await sectionIds(page);
    expect(await railTargets(page)).toEqual(ids);
    // Every old anchor still exists, as a visible section or as a collapsed one inside "Label definitions" or "Process detail".
    const present = new Set(await page.locator("main [id]").evaluateAll((els) => els.map((el) => el.id)));
    for (const id of [
      "in-short",
      "how",
      "relationships",
      "mapping-rules",
      "drafting",
      "confidence",
      "origin",
      "verification",
      "review",
      "adjudication",
      "coverage",
      "gap-analysis",
      "lifecycle",
      "risk-taxonomy",
      "design-decisions",
      "scope",
      "open-questions",
      "copyright",
      "limitations",
      "report",
      "disclaimer",
    ]) {
      expect(present.has(id), id).toBe(true);
    }
    await openAllDetails(page);
    await expectNoHorizontalOverflow(page);
  });

  test("on a phone the rail is one row, so the first section starts in the first screen", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    for (const path of ["/methodology/", "/downloads/"]) {
      await page.goto(path);
      const rail = await page.getByRole("navigation", { name: "On this page" }).boundingBox();
      expect(rail!.height, `rail height on ${path}`).toBeLessThan(80);
      await expect(page.locator("#in-short")).toBeInViewport();
    }
  });

  test("quotes the review figures as the repository records them", async ({ page }) => {
    const root = process.cwd();
    const record = parse(readFileSync(join(root, "review", "decisions.yaml"), "utf8")) as {
      decisions: { id: string; outcome: string }[];
      additions: unknown[];
    };
    let reviewed = 0;
    let disputed = 0;
    let contradictions = 0;
    for (const file of readdirSync(join(root, "review", "verdicts")).filter((f) => f.endsWith(".yaml"))) {
      const v = parse(readFileSync(join(root, "review", "verdicts", file), "utf8")) as Record<string, { verdict?: string }[]>;
      const items = [...(v.verdicts ?? []), ...(v.link_verdicts ?? []), ...(v.risk_verdicts ?? [])];
      reviewed += items.length;
      disputed += items.filter((x) => x.verdict === "disputed").length;
      contradictions += (v.contradictions ?? []).length;
    }
    const fmt = (x: number) => x.toLocaleString("en-GB");

    await page.goto("/methodology/#adjudication");
    const facts = page.getByTestId("adjudication-facts");
    await expect(facts).toBeVisible();
    const values = await facts.locator("dd").allInnerTexts();
    expect(values).toEqual([reviewed, disputed, contradictions, record.decisions.length, record.additions.length].map(fmt));
    // Every entry in the dispute log has a decision.
    expect(record.decisions.length).toBe(disputed + contradictions);

    const outcomes = page.getByTestId("adjudication-outcomes");
    const accepted = record.decisions.filter((d) => d.outcome === "accept_reviewer").length;
    await expect(outcomes.locator("tbody tr").first()).toContainText(fmt(accepted));
    await expect(outcomes.locator("tbody tr").last()).toContainText(fmt(record.decisions.length));

    await expect(page.getByTestId("review-now")).toContainText(
      `${fmt(crosswalk.mappings.filter((m) => m.review_status === "agreed").length)} of ${fmt(crosswalk.mappings.length)}`,
    );
  });

  test("lists every gap in the control library that the open questions record", async ({ page }) => {
    const text = readFileSync(join(process.cwd(), "review", "open-questions.md"), "utf8");
    const section = text.split(/^## Gaps in the canonical control library/m)[1].split(/^Controls that had little/m)[0];
    const bullets = section.split("\n").filter((l) => l.startsWith("- **")).length;
    await page.goto("/methodology/#open-questions");
    await expect(page.locator("details#open-questions")).toHaveAttribute("open", "");
    const gaps = page.getByTestId("control-gaps");
    await gaps.locator("summary").click();
    await expect(gaps.locator("tbody tr")).toHaveCount(bullets);
  });

  test("derives its counts from the data and sends error reports to the About page", async ({ page }) => {
    await page.goto("/methodology/");
    const decisions = page.getByTestId("design-decisions");
    await expect(decisions).toContainText(`${crosswalk.controls.length} controls in ${crosswalk.domains.length} domains`);
    const n = crosswalk.frameworks.length;
    await expect(decisions).toContainText(`With ${n} frameworks, pairwise mapping would need ${((n * (n - 1)) / 2).toLocaleString("en-GB")}`);
    await expect(page.getByTestId("report").getByRole("link")).toHaveAttribute("href", "/about/#contribute");
    await expect(page.getByTestId("report")).toContainText("requirement ID, the control ID");
    await page.goto("/about/");
    await expect(page.getByTestId("report-issue-link")).toHaveAttribute("href", `${REPO_URL}/issues/new`);
  });

  test("is accessible with every block open", async ({ page }) => {
    await page.goto("/methodology/");
    await openAllDetails(page);
    await expectAccessible(page);
  });
});
