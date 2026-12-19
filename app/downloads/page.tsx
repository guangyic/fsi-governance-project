import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink, PageBody, PageHeader, cardClass } from "@/components/ui";
import {
  Code,
  CodeBlock,
  DefTable,
  InShort,
  More,
  OnThisPage,
  Section,
  SubHeading,
  referenceGridClass,
} from "@/components/reference/ui";
import { CSV_FILES, JSON_KEYS, MULTI_SEPARATOR, bqSchema, columnLetter, csvFile } from "@/components/reference/dictionary";
import { fileSize, readSchemaVersions } from "@/components/reference/records";
import { AUTHOR_NAME, REPO_URL, SITE_NAME } from "@/lib/site";
import { buildCoverageIndex, countRisks, formatDate, frameworkCoverage, plural } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Downloads and data dictionary",
  description:
    "Download the crosswalk as JSON or CSV, with a data dictionary, the keys that join the files, worked BigQuery and Google Sheets examples, and the schema version history.",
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
      Initial version: the canonical control library (each control with id, domain, title, summary, risk tier
      applicability, and evidence examples), the framework files with their requirements, the mappings with relationship,
      rationale, and confidence, and the crosswalk.json bundle.
    </p>
  ),
  "1.1.0": (
    <>
      <p>Additive. No existing field was changed or removed.</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>Lifecycle stages: a list of five stages and an optional stage tag on each control.</li>
        <li>
          A <Code>mapping_origin</Code> on each mapping, official or analyst, defaulting to analyst.
        </li>
        <li>Links between frameworks, used to import the mappings that MindForge publishes to other frameworks.</li>
        <li>Risk taxonomy files, with risks, lifecycle stages, the ABS top risk tag, and mitigating controls.</li>
        <li>
          CSV files: <Code>mapping_origin</Code> appended to mappings.csv, <Code>lifecycle_stages</Code> appended to
          canonical_controls.csv, and three new files: requirement_links.csv, risks.csv, and risk_control_mappings.csv.
        </li>
      </ul>
      <p>
        A correction was recorded on 19 December 2026: the 1.0.0 schema files reject unknown fields, so 1.1.0 data fails
        strict validation against them. Validate against the schema files of the same release, or ignore unknown fields.
        From that date every data file must declare the same schema version as the control library.
      </p>
    </>
  ),
  "1.2.0": (
    <>
      <p>Additive in the schema. No field was changed or removed, and the canonical control fields are untouched.</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          A <Code>target_scope</Code> on each link between frameworks (requirement, section, or framework), so that a link
          to a whole section is not read as a link to each paragraph under it. It is required in the bundle.
        </li>
        <li>
          requirement_links.csv gains a <Code>target_scope</Code> column after <Code>target_ref</Code>. A consumer that
          reads columns by position, and not by name, needs to adjust.
        </li>
      </ul>
      <p>Data changes in the same release, which alter ids and values but not the schema:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          Five MAS AIRG requirement ids were renamed because they read as unbroken ranges and were not. No canonical
          control id changed.
        </li>
        <li>
          The review disputes were adjudicated: mappings were retyped, removed, and added, so coverage figures differ from
          the previous release, and no mapping is now flagged as disputed. See{" "}
          <Link href="/methodology/#adjudication" className="link">
            how disputes were adjudicated
          </Link>
          .
        </li>
        <li>High confidence is now allowed only on a requirement checked against the primary source.</li>
        <li>
          The gap analysis became stricter. This is a change in the explorer&apos;s code, not in the data.
        </li>
      </ul>
      <More summary="The five renamed requirement ids">
        <DefTable
          caption="MAS AIRG requirement ids renamed in schema version 1.2.0"
          head={["Old id", "New id"]}
          minWidth="24rem"
          rows={[
            ["mas-airg:1.5-2.2", "mas-airg:1.5-1.6_2.1-2.2"],
            ["mas-airg:4.10-4.13", "mas-airg:4.10_4.12-4.13"],
            ["mas-airg:5.4(a)-(c)", "mas-airg:5.4_5.4(a)_5.4(c)"],
            ["mas-airg:5.11(c)-(e)", "mas-airg:5.11(c)_5.11(e)"],
            ["mas-airg:5.23(c)-(e)", "mas-airg:5.23(c)_5.23(e)"],
          ].map(([a, b]) => ({ key: a, cells: [<Code key="a">{a}</Code>, <Code key="b">{b}</Code>] }))}
        />
      </More>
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

  const descriptions: Record<string, { title: string; text: string }> = {
    "crosswalk.json": {
      title: "Full crosswalk",
      text: "Everything in one file: domains, lifecycle stages, canonical controls, frameworks, requirements, mappings, links between frameworks, risk taxonomies, and the list of unmapped requirements. This is the file the explorer itself reads.",
    },
    "mappings.csv": {
      title: "Mappings",
      text: "One row per mapping from a framework requirement to a canonical control, with the relationship, confidence, review status, mapping origin, rationale, and source. Framework and control names are repeated on each row so that the file can be used on its own.",
    },
    "canonical_controls.csv": {
      title: "Canonical controls",
      text: "One row per canonical control, with its domain, summary, risk tier applicability as three true or false columns, and evidence examples and lifecycle stages separated by a vertical bar.",
    },
    "frameworks.csv": {
      title: "Frameworks",
      text: "One row per framework, with publisher, version, status, source URL, and retrieval date.",
    },
    "requirements.csv": {
      title: "Requirements",
      text: "One row per framework requirement, with its reference, section, summary, verification level, and source URL.",
    },
    "requirement_links.csv": {
      title: "Links between frameworks",
      text: "One row per direct link from a requirement of one framework to a section or requirement of another, with the mapping origin, review status, any note on numbering, and source. Target requirement ids are separated by a vertical bar.",
    },
    "risks.csv": {
      title: "Risks",
      text: "One row per risk in a risk taxonomy, with its dimension, lifecycle stages separated by a vertical bar, the ABS top risk tag, and source.",
    },
    "risk_control_mappings.csv": {
      title: "Risk to control mappings",
      text: "One row per pair of a risk and a canonical control that mitigates it, with the rationale, confidence, mapping origin, and review status.",
    },
  };

  const files = [
    {
      name: "crosswalk.json",
      format: "JSON",
      rows: null as string | null,
      columns: Object.keys(cw),
      columnsLabel: "Top-level keys",
    },
    ...CSV_FILES.map((f) => ({
      name: f.name,
      format: "CSV",
      rows: plural(rowCounts[f.name] ?? 0, "row"),
      columns: [...f.columns],
      columnsLabel: "Columns",
    })),
  ];

  // What the coverage query returns on this release, computed with the explorer's own functions.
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
        title="Downloads"
        intro={
          <>
            The full dataset behind this explorer, as of <time dateTime={cw.data_as_of}>{formatDate(cw.data_as_of)}</time>{" "}
            (schema version {cw.schema_version}), with everything you need to use it: what each file holds, how the files
            join, and how to load them into BigQuery or Google Sheets.
          </>
        }
      />
      <PageBody className={referenceGridClass}>
        <OnThisPage items={CONTENTS} />

        <div className="min-w-0 max-w-3xl">
          <Section id="in-short" title="In short">
            <InShort>
              <li>
                There are {files.length} files: <strong>crosswalk.json</strong>, which holds everything, and{" "}
                {CSV_FILES.length} CSV files, one table each.
              </li>
              <li>
                Use the CSV files in a spreadsheet or a data warehouse. Each has a header row of snake_case column names.
                Use the JSON file in an application.
              </li>
              <li>
                The files join on ids: <Code>framework_id</Code>, <Code>requirement_id</Code>, <Code>control_id</Code>,
                and <Code>risk_id</Code>. The main table is mappings.csv, one row per mapping.
              </li>
              <li>
                This is schema version {cw.schema_version}. Changes follow semantic versioning, and canonical control ids
                are never renumbered or reused.
              </li>
              <li>The data is free to reuse under CC BY 4.0, with credit.</li>
            </InShort>
          </Section>

          <Section id="files" title="The files">
            <ul className="space-y-4" data-testid="download-list">
              {files.map((f) => {
                const size = fileSize(f.name);
                const d = descriptions[f.name];
                return (
                  <li key={f.name} className={cardClass}>
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                      <div className="max-w-xl">
                        <h3 className="text-lg font-semibold">
                          {d?.title ?? f.name} <span className="font-mono text-sm font-normal text-muted">{f.name}</span>
                        </h3>
                        <p className="mt-1 text-sm">{d?.text}</p>
                        <p className="mt-1 text-sm text-muted">
                          {f.format}
                          {size ? `, ${size}` : ""}
                        </p>
                      </div>
                      <a
                        href={`/data/${f.name}`}
                        download
                        data-testid="download-link"
                        className="inline-flex min-h-10 items-center gap-2 rounded-md bg-accent px-3.5 py-2 text-sm font-semibold text-accent-ink hover:opacity-90"
                      >
                        <span aria-hidden="true">↓</span> Download {f.name}
                        {f.rows ? <span className="font-normal"> ({f.rows})</span> : null}
                      </a>
                    </div>
                    <p className="mt-4 text-sm font-medium">{f.columnsLabel}</p>
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {f.columns.map((c) => (
                        <li key={c} className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs">
                          {c}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
            <p className="text-sm text-muted">
              All files are UTF-8. In the CSV files, fields that contain a comma, a quotation mark, or a line break are
              quoted in the standard way, and an empty field means no value.
            </p>
          </Section>

          <Section id="keys" title="How the files join" testId="keys">
            <p>
              Every row has an id, and the files point to each other through those ids. The list below gives the columns
              that identify a row in each file, and the columns that point to another file.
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
                <strong>Start from mappings.csv</strong> for most questions. It already repeats the framework, requirement,
                and control names, so it can often be used on its own.
              </li>
              <li>
                <strong>Not every requirement has a mapping.</strong> Use a left join from requirements.csv to mappings.csv
                to keep requirements with no mapping. The reason a requirement is left unmapped is recorded only in
                crosswalk.json, under <Code>unmapped</Code> ({plural(cw.unmapped.length, "requirement")} in this release).
              </li>
              <li>
                <strong>Some cells hold several values</strong>, separated by a space, a vertical bar, and a space (
                <Code>{MULTI_SEPARATOR}</Code>): evidence examples and lifecycle stages of a control, lifecycle stages of a
                risk, and the target requirement ids of a link. Split them before you join on them.
              </li>
              <li>
                <strong>Lifecycle stage ids</strong> are defined only in crosswalk.json, under <Code>lifecycle_stages</Code>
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
          </Section>

          <Section id="dictionary" title="Data dictionary" testId="dictionary">
            <p>
              What every column means, with the type to load it as and, where the schema fixes them, the allowed values. The
              allowed values are read from the project&apos;s JSON Schemas when the site is built, and the list of columns
              comes from the same code that writes the files, so this dictionary matches the files you download.
            </p>
            {CSV_FILES.map((f, i) => (
              <More
                key={f.name}
                testId={`dictionary-${f.table}`}
                summary={
                  <>
                    {f.name}: {plural(f.columns.length, "column")}
                  </>
                }
              >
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
                <p className="text-sm">Schema for the bq command line tool, in column order:</p>
                <CodeBlock label={`BigQuery schema for ${f.name}`} code={bqSchema(f)} />
              </More>
            ))}
            <More testId="dictionary-json" summary={<>crosswalk.json: {plural(Object.keys(JSON_KEYS).length, "top-level key")}</>}>
              <p className="text-sm">
                The JSON bundle holds the same records as the CSV files, as nested objects and arrays, plus some content that
                has no CSV column. Field names follow the CSV columns, except that each record&apos;s own id is called{" "}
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
            </More>
          </Section>

          <Section id="bigquery" title="Load into BigQuery" testId="bigquery">
            <p>
              Each CSV file loads as one table.{" "}
              {allTextFiles.length > 0 ? (
                <>
                  {allTextFiles.length === 1 ? "One file, " : "Some files, such as "}
                  {allTextFiles[0]}, {allTextFiles.length === 1 ? "holds" : "hold"} text in every column, and BigQuery schema
                  auto-detection cannot recognise the header row of such a file: it names the columns string_field_0,
                  string_field_1, and so on. In the other files it guesses each type from a sample of rows.{" "}
                </>
              ) : (
                "BigQuery schema auto-detection guesses each type from a sample of rows. "
              )}
              So give the schema yourself, with the types from the data dictionary, and skip one header row. With the bq
              command line tool:
            </p>
            <CodeBlock label="Example bq load commands" code={bqLoad} testId="bq-load-example" />
            <p>
              Repeat the load for each file you need, with that file&apos;s schema from the{" "}
              <a href="#dictionary" className="link">
                data dictionary
              </a>
              . In the BigQuery console, create a table from an uploaded file, enter the same columns and types in the
              schema editor, and set the number of header rows to skip to 1. Empty fields load as NULL.
            </p>
            <SubHeading>A worked query: coverage by framework</SubHeading>
            <p>
              This query reproduces the coverage figures of the{" "}
              <Link href="/matrix/" className="link">
                matrix
              </Link>{" "}
              from the two tables loaded above. The rules it applies are set out in{" "}
              <Link href="/methodology/#coverage" className="link">
                how coverage is computed
              </Link>
              .
            </p>
            <CodeBlock label="Example BigQuery SQL query" code={COVERAGE_SQL} testId="sql-example" />
            <More summary="What it returns on this release" testId="sql-expected">
              <p className="text-sm">
                Computed when this page was built, with the same functions the matrix uses. If your result differs, check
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
                    <span key="f" className="whitespace-nowrap font-mono text-xs">{r.id}</span>,
                    r.full,
                    r.partial,
                    r.percent,
                    r.weighted_percent,
                  ],
                }))}
              />
            </More>
            <SubHeading>Joining two files</SubHeading>
            <p>
              A left join keeps the rows that have no match. This query lists the requirements that no canonical control
              covers, which the gap analysis shows as not assessed.
              {` On this release it returns ${plural(uncoveredRequirements, "row")}.`}
            </p>
            <CodeBlock label="Example BigQuery SQL join" code={JOIN_SQL} testId="sql-join-example" />
            <p>To split a cell that holds several values into one row each:</p>
            <CodeBlock label="Example BigQuery SQL for separated values" code={STAGES_SQL} />
            <p className="text-sm text-muted">
              These examples were written against the published column names and checked against this release&apos;s data
              outside BigQuery. They have not been run in BigQuery itself. Replace your_project with your own project id.
            </p>
          </Section>

          <Section id="sheets" title="Open in Google Sheets" testId="sheets">
            <ol className="list-decimal space-y-2 pl-6">
              <li>Download the CSV files you need from this page.</li>
              <li>
                In Google Sheets, choose File, then Import, then Upload, and pick a file. Choose to insert it as a new sheet,
                with a comma as the separator.
              </li>
              <li>
                Clear the option to convert text to numbers, dates, and formulas. Otherwise a reference such as 4.10 can turn
                into the number 4.1.
              </li>
              <li>Rename each sheet after its file, without .csv, for example mappings and requirements.</li>
            </ol>
            <p>
              To bring a column from one sheet into another, look it up on the shared id. For example, to show each
              requirement&apos;s summary next to its mappings, put this in the first empty column of row 2 of the mappings
              sheet and fill it down:
            </p>
            <CodeBlock label="Example Google Sheets formula" code={lookupFormula} testId="sheets-formula" />
            <p>
              Column {reqIdCol} of mappings.csv is <Code>requirement_id</Code>. For a count of mappings by framework and
              relationship, insert a pivot table on the mappings sheet with <Code>framework_id</Code> as rows,{" "}
              <Code>relationship</Code> as columns, and the count of <Code>control_id</Code> as values.
            </p>
          </Section>

          <Section id="schema" title="Schema version and stability" testId="schema">
            <p>
              This release follows schema version <strong data-testid="schema-version">{cw.schema_version}</strong>. The
              schema is a contract shared with a companion application, an AI use-case triage app, which reads the risk tier
              applicability and evidence examples of the canonical controls.
            </p>
            <SubHeading>What is promised</SubHeading>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>Semantic versioning.</strong> A major version for a breaking change, a minor version for an additive
                change, and a patch version for a clarification. Every change to the schema files or to the shape of
                crosswalk.json is recorded in the changelog, summarised below.
              </li>
              <li>
                <strong>Stable control ids.</strong> A canonical control id is never renumbered or reused. The control fields
                (id, domain, title, summary, risk tier applicability, and evidence examples) have kept their shape since
                version 1.0.0.
              </li>
              <li>
                <strong>The version is in the data.</strong> crosswalk.json carries <Code>schema_version</Code>, and every
                data file must declare the same version.
              </li>
            </ul>
            <SubHeading>What is not promised</SubHeading>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>The values change between releases.</strong> Mappings are added, retyped, and removed as the review
                goes on, and coverage figures move with them.
              </li>
              <li>
                <strong>Requirement ids can change</strong> when one turns out to be wrong. Five MAS AIRG ids were renamed in
                version 1.2.0. Such changes are listed in the changelog with the schema changes.
              </li>
              <li>
                <strong>Column order can change.</strong> Version 1.2.0 inserted a column in the middle of
                requirement_links.csv.
              </li>
            </ul>
            <SubHeading>How to consume the data safely</SubHeading>
            <ul className="list-disc space-y-2 pl-6">
              <li>Read CSV columns by name, not by position.</li>
              <li>
                Ignore fields you do not know, or validate against the schema files of the same release. The schema files
                reject unknown fields, so data from a newer minor version fails strict validation against older schema
                files.
              </li>
              <li>Key on ids, not on titles, which can be reworded.</li>
              <li>Check <Code>schema_version</Code> before you load a new release.</li>
            </ul>
            <p>
              The formal definitions are JSON Schema files (draft 2020-12), kept in the{" "}
              <ExternalLink href={`${REPO_URL}/tree/main/schema`}>schema folder of the repository</ExternalLink>. This page
              describes everything they define for the published files.
            </p>
          </Section>

          <Section id="changes" title="Schema changes by version" testId="changes">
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
          </Section>

          <Section id="licence" title="Licence and attribution">
            <p>
              The data is licensed under Creative Commons Attribution 4.0 International (CC BY 4.0): you may share and adapt
              it, including commercially, provided that you give credit and indicate any changes. The source code is under
              the MIT licence. The full terms are in the LICENSE and LICENSE-DATA files in the project repository.
            </p>
            <p>
              Suggested credit: {AUTHOR_NAME}, {SITE_NAME}, {REPO_URL}, licensed under CC BY 4.0.
            </p>
            <p>
              The framework documents themselves belong to their publishers. This dataset holds paraphrased summaries with
              links to the sources and, for paywalled standards, identifiers, short titles, and our own one-line summaries
              only.
            </p>
          </Section>
        </div>
      </PageBody>
    </>
  );
}
