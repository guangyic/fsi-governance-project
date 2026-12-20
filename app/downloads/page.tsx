import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Disclosure, ExternalLink, PageBody, PageHeader, cardClass } from "@/components/ui";
import { Code, CodeBlock, DefTable, InShort, OnThisPage, Section, SubHeading, referenceGridClass } from "@/components/reference/ui";
import { CSV_FILES, JSON_KEYS, MULTI_SEPARATOR, bqSchema, columnLetter, csvFile } from "@/components/reference/dictionary";
import { fileSize, readSchemaVersions } from "@/components/reference/records";
import { AUTHOR_NAME, REPO_URL, SITE_NAME } from "@/lib/site";
import { buildCoverageIndex, countRisks, formatDate, frameworkCoverage, plural } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Data",
  description:
    "Download the crosswalk dataset as JSON or CSV, with a data dictionary, the keys that join the files, BigQuery and Google Sheets examples, and the schema version history.",
};

const CONTENTS = [
  ["in-short", "In short"],
  ["files", "The files"],
  ["keys", "How the files join"],
  ["dictionary", "Data dictionary"],
  ["bigquery", "Load into BigQuery"],
  ["sheets", "Open in Google Sheets"],
  ["schema", "Schema version and stability"],
  ["changes", "Schema changes by version"],
  ["licence", "Licence and attribution"],
] as const;

const n = (value: number) => value.toLocaleString("en-GB");

const TABLE = (name: string) => `\`your_project.crosswalk.${name}\``;

/** Coverage by framework, computed the way the matrix computes it. */
const COVERAGE_SQL = `-- Coverage of the canonical controls by each framework, computed as on the matrix page.
-- A framework's strength on a control is its strongest mapping to that control:
-- equivalent or broader = 1, partial or narrower = 0.5, related = 0.
WITH strength AS (
  SELECT
    framework_id,
    control_id,
    MAX(CASE relationship
          WHEN 'equivalent' THEN 1.0
          WHEN 'broader' THEN 1.0
          WHEN 'partial' THEN 0.5
          WHEN 'narrower' THEN 0.5
          ELSE 0.0
        END) AS strength
  FROM ${TABLE("mappings")}
  GROUP BY framework_id, control_id
),
total AS (
  SELECT COUNT(*) AS controls
  FROM ${TABLE("canonical_controls")}
)
SELECT
  s.framework_id,
  COUNTIF(s.strength = 1) AS controls_full,
  COUNTIF(s.strength = 0.5) AS controls_partial,
  ROUND(100 * COUNTIF(s.strength > 0) / t.controls) AS coverage_percent,
  ROUND(100 * SUM(s.strength) / t.controls) AS weighted_coverage_percent
FROM strength AS s
CROSS JOIN total AS t
GROUP BY s.framework_id, t.controls
ORDER BY weighted_coverage_percent DESC, s.framework_id;`;

/** A join across two files on requirement_id. */
const JOIN_SQL = `-- Requirements that no canonical control covers: no mapping at all, or related mappings only.
SELECT
  r.framework_id,
  r.requirement_id,
  r.title
FROM ${TABLE("requirements")} AS r
LEFT JOIN ${TABLE("mappings")} AS m
  ON m.requirement_id = r.requirement_id
  AND m.relationship != 'related'
WHERE m.requirement_id IS NULL
ORDER BY r.framework_id, r.requirement_id;`;

const STAGES_SQL = `-- One row per control and lifecycle stage, from the separated list in one cell.
SELECT
  control_id,
  stage_id
FROM ${TABLE("canonical_controls")},
  UNNEST(SPLIT(lifecycle_stages, '${MULTI_SEPARATOR}')) AS stage_id
ORDER BY control_id, stage_id;`;

/** Plain-language summary of each schema version in schema/CHANGELOG.md. */
const VERSION_NOTES: Record<string, ReactNode> = {
  "1.0.0": (
    <p>
      Initial version. It defined the canonical control library, with each control&apos;s ID, domain, title, summary,
      risk tier applicability, and evidence examples. It also defined the framework files with their requirements, the
      mappings with relationship, rationale, and confidence, and the crosswalk.json bundle.
    </p>
  ),
  "1.1.0": (
    <>
      <p>Additive. No existing field changed or went away.</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>Lifecycle stages: a list of 5 stages and an optional stage tag on each control.</li>
        <li>
          A <Code>mapping_origin</Code> on each mapping, official or analyst, defaulting to analyst.
        </li>
        <li>Links between frameworks, for the mappings that MindForge publishes to other frameworks.</li>
        <li>Risk taxonomy files, with risks, lifecycle stages, the ABS top risk tag, and mitigating controls.</li>
        <li>
          CSV files: <Code>mapping_origin</Code> at the end of mappings.csv, <Code>lifecycle_stages</Code> at the end of
          canonical_controls.csv, and 3 new files: requirement_links.csv, risks.csv, and risk_control_mappings.csv.
        </li>
      </ul>
      <p>
        A correction followed on 19 December 2026. The 1.0.0 schema files reject unknown fields, so 1.1.0 data fails strict
        validation against them. Validate against the schema files of the same release, or ignore unknown fields. Since
        that date every data file must declare the same schema version as the control library.
      </p>
    </>
  ),
  "1.2.0": (
    <>
      <p>Additive in the schema. No field changed or went away, and the canonical control fields are untouched.</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          A <Code>target_scope</Code> on each link between frameworks (requirement, section, or framework). A link to a
          whole section then no longer reads as a link to each paragraph under it. The bundle requires it.
        </li>
        <li>
          requirement_links.csv gains a <Code>target_scope</Code> column after <Code>target_ref</Code>. A consumer that
          reads columns by position, and not by name, needs to adjust.
        </li>
      </ul>
      <p>Data changes in the same release, which alter IDs and values but not the schema:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          The project renamed 5 MAS AIRG requirement IDs that read as unbroken ranges and were not. No canonical control ID
          changed.
        </li>
        <li>
          The adjudicator decided the review disputes: it retyped, removed, and added mappings. Coverage figures therefore
          differ from the previous release, and no mapping is now disputed. See{" "}
          <Link href="/methodology/#adjudication" className="link">
            how disputes were adjudicated
          </Link>
          .
        </li>
        <li>High confidence now requires a requirement verified against the primary source.</li>
        <li>The gap analysis became stricter. This change is in the crosswalk&apos;s code, not in the data.</li>
      </ul>
      <Disclosure title="The 5 renamed requirement IDs">
        <DefTable
          caption="MAS AIRG requirement IDs renamed in schema version 1.2.0"
          head={["Old ID", "New ID"]}
          minWidth="24rem"
          rows={[
            ["mas-airg:1.5-2.2", "mas-airg:1.5-1.6_2.1-2.2"],
            ["mas-airg:4.10-4.13", "mas-airg:4.10_4.12-4.13"],
            ["mas-airg:5.4(a)-(c)", "mas-airg:5.4_5.4(a)_5.4(c)"],
            ["mas-airg:5.11(c)-(e)", "mas-airg:5.11(c)_5.11(e)"],
            ["mas-airg:5.23(c)-(e)", "mas-airg:5.23(c)_5.23(e)"],
          ].map(([a, b]) => ({ key: a, cells: [<Code key="a">{a}</Code>, <Code key="b">{b}</Code>] }))}
        />
      </Disclosure>
    </>
  ),
};

function ValueList({ values }: { values: readonly string[] }) {
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {values.map((v) => (
        <Code key={v}>{v}</Code>
      ))}
    </span>
  );
}

/** A file name that may wrap only after an underscore or before the extension, never mid-word. */
function BreakableName({ name }: { name: string }) {
  const parts = name.split(/(?<=_)|(?=\.)/);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 ? <wbr /> : null}
          {p}
        </span>
      ))}
    </>
  );
}

/** A collapsed top-level section of the page. A link to its id opens it. */
function Block({ id, title, count, testId, children }: { id: string; title: string; count?: number; testId?: string; children: ReactNode }) {
  return (
    <Disclosure id={id} title={title} count={count} level={2} variant="plain" testId={testId}>
      <div className="prose-block">{children}</div>
    </Disclosure>
  );
}

export default function DownloadsPage() {
  const cw = getCrosswalk();
  const rcmCount = cw.risk_taxonomies.reduce(
    (n, t) => n + t.risks.reduce((k, r) => k + r.mitigating_controls.length, 0),
    0,
  );
  const rowCounts: Record<string, number> = {
    "mappings.csv": cw.mappings.length,
    "canonical_controls.csv": cw.controls.length,
    "frameworks.csv": cw.frameworks.length,
    "requirements.csv": cw.requirements.length,
    "requirement_links.csv": cw.requirement_links.length,
    "risks.csv": countRisks(cw.risk_taxonomies),
    "risk_control_mappings.csv": rcmCount,
  };

  /** What each file holds, in a phrase. Columns are in the data dictionary. */
  const holds: Record<string, string> = {
    "crosswalk.json": "Everything in one file, including the reasons requirements stay unmapped. For applications.",
    "mappings.csv": "One row per mapping, with framework and control names on each row. Start here.",
    "canonical_controls.csv": "One row per control, with its domain, risk tiers, and evidence examples.",
    "frameworks.csv": "One row per framework, with publisher, version, status, and source.",
    "requirements.csv": "One row per requirement, with its reference, summary, and verification.",
    "requirement_links.csv": "One row per link from a requirement to another framework.",
    "risks.csv": "One row per risk, with its dimension, stages, and ABS top risk tag.",
    "risk_control_mappings.csv": "One row per pair of a risk and a control that mitigates it.",
  };

  const files = [
    { name: "crosswalk.json", format: "JSON", rows: null as number | null },
    ...CSV_FILES.map((f) => ({ name: f.name, format: "CSV", rows: rowCounts[f.name] ?? 0 })),
  ];

  // What the coverage query returns on this release, computed with the crosswalk's own functions.
  const index = buildCoverageIndex(cw.mappings);
  const frameworksWithMappings = new Set(cw.mappings.map((m) => m.framework_id));
  const coverageRows = cw.frameworks
    .filter((f) => frameworksWithMappings.has(f.id))
    .map((f) => ({ id: f.id, ...frameworkCoverage(index, f.id, cw.controls) }))
    .sort((a, b) => b.weighted_percent - a.weighted_percent || a.id.localeCompare(b.id));
  const covering = new Set(cw.mappings.filter((m) => m.relationship !== "related").map((m) => m.requirement_id));
  const uncoveredRequirements = cw.requirements.filter((r) => !covering.has(r.id)).length;

  // Files with no typed column: BigQuery cannot tell their header row from the data.
  const allTextFiles = CSV_FILES.filter((f) => f.columns.every((c) => f.docs[c].type === "STRING")).map((f) => f.name);

  const mappingsDoc = csvFile("mappings.csv");
  const requirementsDoc = csvFile("requirements.csv");
  const controlsDoc = csvFile("canonical_controls.csv");
  const bqLoad = `# Create a dataset once, in your default project
bq mk --dataset crosswalk

# Load a file: skip its header row and give the column types from the data dictionary
bq load --source_format=CSV --skip_leading_rows=1 --allow_quoted_newlines \\
  crosswalk.mappings ./mappings.csv \\
  ${bqSchema(mappingsDoc)}

bq load --source_format=CSV --skip_leading_rows=1 --allow_quoted_newlines \\
  crosswalk.canonical_controls ./canonical_controls.csv \\
  ${bqSchema(controlsDoc)}`;

  const reqIdCol = columnLetter(mappingsDoc, "requirement_id");
  const lookupFormula = `=XLOOKUP(${reqIdCol}2, requirements!${columnLetter(requirementsDoc, "requirement_id")}:${columnLetter(requirementsDoc, "requirement_id")}, requirements!${columnLetter(requirementsDoc, "summary")}:${columnLetter(requirementsDoc, "summary")}, "")`;

  const versions = readSchemaVersions();
  const changelogUrl = `${REPO_URL}/blob/main/schema/CHANGELOG.md`;

  return (
    <>
      <PageHeader
        title="Data"
        intro="Download the dataset behind the crosswalk as JSON or CSV, free to reuse with credit."
      />
      <PageBody className={referenceGridClass}>
        <OnThisPage items={CONTENTS} />

        <div className="min-w-0 max-w-3xl">
          <Section id="in-short" title="In short">
            <InShort>
              <li>
                {files.length} files: <strong>crosswalk.json</strong>, which holds everything, and {CSV_FILES.length} CSV
                files, one table each. Start with mappings.csv.
              </li>
              <li>
                Use the CSV files in a spreadsheet or a data warehouse, and the JSON file in an application. Each CSV file
                has a header row of snake_case column names.
              </li>
              <li>
                The files join on IDs: <Code>framework_id</Code>, <Code>requirement_id</Code>, <Code>control_id</Code>,
                and <Code>risk_id</Code>.
              </li>
              <li>
                Changes follow semantic versioning, and the project never renumbers or reuses a canonical control ID.
              </li>
            </InShort>
          </Section>

          <Section id="files" title="The files">
            <div className="overflow-x-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="The files">
              <table className="w-full min-w-[19rem] text-left text-sm" data-testid="download-list">
                <caption className="sr-only">The files of the dataset, with their row counts and what each holds</caption>
                <thead className="bg-surface">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      File
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      Rows
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      What it holds
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {files.map((f) => {
                    const size = fileSize(f.name);
                    return (
                      <tr key={f.name} data-file={f.name}>
                        <th scope="row" className="px-3 py-2.5 align-top font-normal md:min-w-60">
                          <a
                            href={`/data/${f.name}`}
                            download
                            data-testid="download-link"
                            className="link inline-flex min-h-6 items-baseline gap-1 font-mono text-[13px] font-semibold"
                          >
                            <span aria-hidden="true">↓</span>
                            <span>
                              <span className="sr-only">Download </span>
                              <BreakableName name={f.name} />
                            </span>
                          </a>
                          <span className="block text-xs text-muted">
                            {f.format}
                            {size ? `, ${size}` : ""}
                          </span>
                        </th>
                        <td className="px-3 py-2.5 text-right align-top tabular-nums">
                          {f.rows === null ? <span className="text-muted">All</span> : n(f.rows)}
                        </td>
                        <td className="px-3 py-2.5 align-top">{holds[f.name]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted">
              All files are UTF-8. The CSV files quote any field that holds a comma, a quotation mark, or a line break in the
              standard way. An empty field means no value.
            </p>
          </Section>

          <div className="mt-12 border-t border-line">
            <Block id="keys" title="How the files join" testId="keys">
              <p>
                Every row has an ID, and the files point to each other through those IDs. The list gives the columns that
                identify a row in each file, and the columns that point to another file.
              </p>
              <ul className="divide-y divide-line rounded-lg border border-line" data-testid="keys-table">
                {CSV_FILES.map((f) => {
                  const joins = f.columns.filter((c) => f.docs[c].joins);
                  return (
                    <li key={f.name} className="px-4 py-3">
                      <p>
                        <span className="font-mono text-sm font-semibold">{f.name}</span>
                        <span className="text-sm text-muted">: one row per {f.rowIs}</span>
                      </p>
                      <dl className="mt-1.5 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_minmax(0,1fr)]">
                        <dt className="text-muted">Identified by</dt>
                        <dd className="flex flex-wrap gap-1">
                          {f.key.map((k, i) => (
                            <span key={k}>
                              {i > 0 ? <span className="text-muted">+ </span> : null}
                              <Code>{k}</Code>
                            </span>
                          ))}
                        </dd>
                        <dt className="text-muted">Joins to</dt>
                        <dd>
                          {joins.length === 0 ? (
                            <span className="text-muted">Nothing: other files point to it</span>
                          ) : (
                            <ul className="space-y-0.5">
                              {joins.map((c) => (
                                <li key={c}>
                                  <Code>{c}</Code> to <Code>{f.docs[c].joins}</Code>
                                  {f.docs[c].multi ? " (each value)" : ""}
                                </li>
                              ))}
                            </ul>
                          )}
                        </dd>
                      </dl>
                    </li>
                  );
                })}
              </ul>
              <ul className="list-disc space-y-2 pl-6">
                <li>
                  <strong>Start from mappings.csv</strong> for most questions. It repeats the framework, requirement, and
                  control names, so it often stands on its own.
                </li>
                <li>
                  <strong>Not every requirement has a mapping.</strong> Use a left join from requirements.csv to
                  mappings.csv to keep requirements with no mapping. Only crosswalk.json records why a requirement stays
                  unmapped, under <Code>unmapped</Code> ({plural(cw.unmapped.length, "requirement")} in this release).
                </li>
                <li>
                  <strong>Some cells hold several values</strong>, separated by &ldquo;<Code>{MULTI_SEPARATOR}</Code>
                  &rdquo; (a space, a vertical bar, and a space). These are a control&apos;s evidence examples and
                  lifecycle stages, a risk&apos;s lifecycle stages, and a link&apos;s target requirement IDs. Split them
                  before you join on them.
                </li>
                <li>
                  <strong>Lifecycle stage IDs</strong> appear only in crosswalk.json, under <Code>lifecycle_stages</Code>
                  {cw.lifecycle_stages.length > 0 ? (
                    <>
                      :{" "}
                      {cw.lifecycle_stages.map((s, i) => (
                        <span key={s.id}>
                          {i > 0 ? (i === cw.lifecycle_stages.length - 1 ? ", and " : ", ") : ""}
                          <Code>{s.id}</Code> ({s.name})
                        </span>
                      ))}
                      .
                    </>
                  ) : (
                    "."
                  )}
                </li>
              </ul>
            </Block>

            <Block id="dictionary" title="Data dictionary" count={CSV_FILES.length + 1} testId="dictionary">
              <p>
                What every column means, its type, and its allowed values where the schema fixes them. The build reads the
                allowed values from the project&apos;s JSON Schemas and takes the column list from the code that writes the
                files. So this dictionary matches the files you download.
              </p>
              {CSV_FILES.map((f, i) => (
                <Disclosure key={f.name} testId={`dictionary-${f.table}`} title={f.name} count={f.columns.length}>
                  <div className="prose-block">
                    <p className="text-sm">
                      One row per {f.rowIs}. {i === 0 ? "This is the main table." : ""}
                    </p>
                    <DefTable
                      caption={`Columns of ${f.name}`}
                      head={["Column", "Type", "Meaning"]}
                      minWidth="36rem"
                      rows={f.columns.map((c) => {
                        const d = f.docs[c];
                        return {
                          key: c,
                          cells: [
                            <Code key="c">{c}</Code>,
                            <span key="t" className="font-mono text-xs">
                              {d.type}
                            </span>,
                            <span key="m">
                              {d.text}
                              {d.multi ? " Several values, separated by a vertical bar." : ""}
                              {d.joins ? (
                                <>
                                  {" "}
                                  Joins to <Code>{d.joins}</Code>.
                                </>
                              ) : null}
                              {d.values ? <ValueList values={d.values} /> : null}
                            </span>,
                          ],
                        };
                      })}
                    />
                    <CodeBlock label={`bq schema for ${f.name}, in column order`} code={bqSchema(f)} />
                  </div>
                </Disclosure>
              ))}
              <Disclosure testId="dictionary-json" title="crosswalk.json" count={Object.keys(JSON_KEYS).length}>
                <div className="prose-block">
                  <p className="text-sm">
                    The JSON bundle holds the same records as the CSV files, as nested objects and arrays, plus some content
                    with no CSV column. Field names follow the CSV columns, except that each record&apos;s own ID is{" "}
                    <Code>id</Code>, and a control&apos;s domain is <Code>domain</Code>.
                  </p>
                  <DefTable
                    caption="Top-level keys of crosswalk.json"
                    head={["Key", "What it holds"]}
                    minWidth="28rem"
                    rows={(Object.keys(JSON_KEYS) as (keyof typeof JSON_KEYS)[]).map((k) => ({
                      key: k,
                      cells: [<Code key="k">{k}</Code>, JSON_KEYS[k]],
                    }))}
                  />
                </div>
              </Disclosure>
            </Block>

            <Block id="bigquery" title="Load into BigQuery" testId="bigquery">
              <p>
                Each CSV file loads as one table.{" "}
                {allTextFiles.length > 0 ? (
                  <>
                    {allTextFiles.length === 1 ? "One file, " : "Some files, such as "}
                    {allTextFiles[0]}, {allTextFiles.length === 1 ? "holds" : "hold"} text in every column. BigQuery schema
                    auto-detection cannot recognise the header row of such a file, so it names the columns string_field_0,
                    string_field_1, and so on.{" "}
                  </>
                ) : null}
                So give the schema yourself, with the types from the data dictionary, and skip one header row. With the bq
                command line tool:
              </p>
              <CodeBlock label="bq load commands" code={bqLoad} testId="bq-load-example" />
              <p>
                Repeat the load for each file you need, with its schema from the{" "}
                <a href="#dictionary" className="link">
                  data dictionary
                </a>
                . In the BigQuery console, create a table from an uploaded file, enter the same columns and types, and set
                the header rows to skip to 1. Empty fields load as NULL.
              </p>
              <SubHeading>A starter query: coverage by framework</SubHeading>
              <p>
                This query reproduces the coverage figures of the{" "}
                <Link href="/matrix/" className="link">
                  matrix
                </Link>{" "}
                from the 2 tables above. It applies the rules in{" "}
                <Link href="/methodology/#coverage" className="link">
                  how coverage is computed
                </Link>
                .
              </p>
              <CodeBlock label="Coverage query (BigQuery SQL)" code={COVERAGE_SQL} testId="sql-example" />
              <Disclosure title="What it returns on this release" testId="sql-expected">
                <div className="prose-block">
                  <p className="text-sm">
                    The build computed this table with the same functions the matrix uses. If your result differs, check
                    that you loaded the files of the same release.
                  </p>
                  <DefTable
                    caption="Expected result of the coverage query"
                    head={["framework_id", "controls_full", "controls_partial", "coverage_percent", "weighted_coverage_percent"]}
                    minWidth="40rem"
                    numeric={[1, 2, 3, 4]}
                    rows={coverageRows.map((r) => ({
                      key: r.id,
                      cells: [
                        <span key="f" className="whitespace-nowrap font-mono text-xs">
                          {r.id}
                        </span>,
                        r.full,
                        r.partial,
                        r.percent,
                        r.weighted_percent,
                      ],
                    }))}
                  />
                </div>
              </Disclosure>
              <SubHeading>Joining two files</SubHeading>
              <p>
                A left join keeps the rows that have no match. This query lists the requirements that no control covers,
                which the gap analysis shows as not assessed. On this release it returns{" "}
                {plural(uncoveredRequirements, "row")}.
              </p>
              <CodeBlock label="Join query (BigQuery SQL)" code={JOIN_SQL} testId="sql-join-example" />
              <CodeBlock label="Split a cell with several values (BigQuery SQL)" code={STAGES_SQL} />
              <p className="text-sm text-muted">
                The project wrote these examples against the published column names and checked them against this
                release&apos;s data outside BigQuery. It has not run them in BigQuery itself. Replace your_project with your
                own project ID.
              </p>
            </Block>

            <Block id="sheets" title="Open in Google Sheets" testId="sheets">
              <ol className="list-decimal space-y-2 pl-6">
                <li>Download the CSV files you need from this page.</li>
                <li>
                  In Google Sheets, choose File, then Import, then Upload, and select a file. Choose to insert it as a new
                  sheet, with a comma as the separator.
                </li>
                <li>
                  Clear the option to convert text to numbers, dates, and formulas. Otherwise a reference such as 4.10 can
                  turn into the number 4.1.
                </li>
                <li>Rename each sheet after its file, without .csv, for example mappings and requirements.</li>
              </ol>
              <p>
                To bring a column from one sheet into another, look it up on the shared ID. For example, to show each
                requirement&apos;s summary next to its mappings, put this in the first empty column of row 2 of the
                mappings sheet and fill it down:
              </p>
              <CodeBlock label="Google Sheets formula" code={lookupFormula} testId="sheets-formula" />
              <p>
                Column {reqIdCol} of mappings.csv is <Code>requirement_id</Code>. For a count of mappings by framework and
                relationship, insert a pivot table on the mappings sheet with <Code>framework_id</Code> as rows,{" "}
                <Code>relationship</Code> as columns, and the count of <Code>control_id</Code> as values.
              </p>
            </Block>

            <Block id="schema" title="Schema version and stability" testId="schema">
              <p>
                This release follows schema version <strong data-testid="schema-version">{cw.schema_version}</strong>. The
                schema is a contract with a companion application, an AI use-case triage app, which reads the risk tier
                applicability and evidence examples of the canonical controls.
              </p>
              <SubHeading>What the project promises</SubHeading>
              <ul className="list-disc space-y-2 pl-6">
                <li>
                  <strong>Semantic versioning.</strong> A major version for a breaking change, a minor version for an
                  additive change, and a patch version for a clarification. The changelog records every change to the
                  schema files or to the shape of crosswalk.json.
                </li>
                <li>
                  <strong>Stable control IDs.</strong> The project never renumbers or reuses a canonical control ID. The
                  control fields (ID, domain, title, summary, risk tier applicability, and evidence examples) have kept their
                  shape since version 1.0.0.
                </li>
                <li>
                  <strong>The version is in the data.</strong> crosswalk.json carries <Code>schema_version</Code>, and
                  every data file must declare the same version.
                </li>
              </ul>
              <SubHeading>What it does not promise</SubHeading>
              <ul className="list-disc space-y-2 pl-6">
                <li>
                  <strong>Stable values.</strong> The project adds, retypes, and removes mappings as review goes on, and
                  coverage figures move with them.
                </li>
                <li>
                  <strong>Stable requirement IDs.</strong> The project renames an ID that turns out to be wrong, as it did
                  for 5 MAS AIRG IDs in version 1.2.0. The changelog lists such changes.
                </li>
                <li>
                  <strong>Stable column order.</strong> Version 1.2.0 inserted a column in the middle of
                  requirement_links.csv.
                </li>
              </ul>
              <SubHeading>How to consume the data safely</SubHeading>
              <ul className="list-disc space-y-2 pl-6">
                <li>Read CSV columns by name, not by position.</li>
                <li>
                  Ignore fields you do not know, or validate against the schema files of the same release. The schema files
                  reject unknown fields, so newer data fails strict validation against older schema files.
                </li>
                <li>Key on IDs, not on titles, which can change.</li>
                <li>
                  Check <Code>schema_version</Code> before you load a new release.
                </li>
              </ul>
              <p>
                JSON Schema files (draft 2020-12) in the{" "}
                <ExternalLink href={`${REPO_URL}/tree/main/schema`}>schema folder of the repository</ExternalLink> hold the
                formal definitions. This page describes everything they define for the published files.
              </p>
            </Block>

            <Block id="changes" title="Schema changes by version" count={versions?.length} testId="changes">
              {versions ? (
                <ol className="space-y-4" data-testid="schema-versions">
                  {[...versions].reverse().map((v) => (
                    <li key={v.version} className={cardClass}>
                      <h3 className="text-lg font-semibold">
                        {v.version}{" "}
                        <span className="text-sm font-normal text-muted">
                          <time dateTime={v.date}>{formatDate(v.date)}</time>
                          {v.version === cw.schema_version ? ", this release" : ""}
                        </span>
                      </h3>
                      <div className="prose-block mt-2 text-sm">
                        {VERSION_NOTES[v.version] ?? (
                          <p>
                            See the <ExternalLink href={changelogUrl}>schema changelog</ExternalLink> for this version.
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>
                  See the <ExternalLink href={changelogUrl}>schema changelog</ExternalLink>.
                </p>
              )}
            </Block>
          </div>

          <Section id="licence" title="Licence and attribution">
            <p>
              The data uses Creative Commons Attribution 4.0 International (CC BY 4.0). You may share and adapt it, including
              commercially, if you give credit and indicate any changes. The code uses the MIT licence. The LICENSE and
              LICENSE-DATA files in the repository hold the full terms.
            </p>
            <p>Suggested credit:</p>
            <p className={`${cardClass} font-mono text-sm`} data-testid="suggested-credit">
              {AUTHOR_NAME}, {SITE_NAME}, {REPO_URL}, licensed under CC BY 4.0.
            </p>
            <p>
              The framework documents belong to their publishers. The dataset holds paraphrased summaries with links to the
              sources and, for paywalled standards, only identifiers, short titles, and the project&apos;s own one-line
              summaries.
            </p>
          </Section>
        </div>
      </PageBody>
    </>
  );
}
