import type { Metadata } from "next";
import { PageBody, PageHeader, cardClass } from "@/components/ui";
import { AUTHOR_NAME, REPO_URL, SITE_NAME } from "@/lib/site";
import {
  CONTROLS_COLUMNS,
  FRAMEWORKS_COLUMNS,
  MAPPINGS_COLUMNS,
  REQUIREMENTS_COLUMNS,
  REQUIREMENT_LINKS_COLUMNS,
  RISKS_COLUMNS,
  RISK_CONTROL_MAPPINGS_COLUMNS,
} from "@/lib/build-crosswalk";
import { countRisks, formatDate, plural } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Downloads",
  description: "Download the crosswalk as JSON or as BigQuery-friendly CSV files.",
};

const SQL = `-- Canonical controls that each framework covers in full, leaving out disputed mappings
SELECT
  framework_id,
  COUNT(DISTINCT control_id) AS controls_fully_covered
FROM \`your_project.crosswalk.mappings\`
WHERE relationship IN ('equivalent', 'broader')
  AND review_status != 'disputed'
GROUP BY framework_id
ORDER BY controls_fully_covered DESC;`;

export default function DownloadsPage() {
  const cw = getCrosswalk();
  const files = [
    {
      name: "crosswalk.json",
      format: "JSON",
      title: "Full crosswalk",
      description:
        "Everything in one file: domains, lifecycle stages, canonical controls, frameworks, requirements, mappings, links between frameworks, risk taxonomies, and the list of unmapped requirements. This is the file the explorer itself reads.",
      rows: null as string | null,
      columns: Object.keys(cw),
      columnsLabel: "Top-level keys",
    },
    {
      name: "mappings.csv",
      format: "CSV",
      title: "Mappings",
      description:
        "One row per mapping from a framework requirement to a canonical control, with the relationship, confidence, review status, mapping origin, rationale, and source. Framework and control names are repeated on each row so that the file can be used on its own.",
      rows: plural(cw.mappings.length, "row"),
      columns: [...MAPPINGS_COLUMNS],
      columnsLabel: "Columns",
    },
    {
      name: "canonical_controls.csv",
      format: "CSV",
      title: "Canonical controls",
      description:
        "One row per canonical control, with its domain, summary, risk tier applicability as three boolean columns, and evidence examples and lifecycle stages separated by a vertical bar.",
      rows: plural(cw.controls.length, "row"),
      columns: [...CONTROLS_COLUMNS],
      columnsLabel: "Columns",
    },
    {
      name: "frameworks.csv",
      format: "CSV",
      title: "Frameworks",
      description: "One row per framework, with publisher, version, status, source URL, and retrieval date.",
      rows: plural(cw.frameworks.length, "row"),
      columns: [...FRAMEWORKS_COLUMNS],
      columnsLabel: "Columns",
    },
    {
      name: "requirements.csv",
      format: "CSV",
      title: "Requirements",
      description: "One row per framework requirement, with its reference, section, summary, verification level, and source URL.",
      rows: plural(cw.requirements.length, "row"),
      columns: [...REQUIREMENTS_COLUMNS],
      columnsLabel: "Columns",
    },
    {
      name: "requirement_links.csv",
      format: "CSV",
      title: "Links between frameworks",
      description:
        "One row per direct link from a requirement of one framework to a section or requirement of another, with the mapping origin, review status, any note on numbering, and source. Target requirement ids are separated by a vertical bar.",
      rows: plural(cw.requirement_links.length, "row"),
      columns: [...REQUIREMENT_LINKS_COLUMNS],
      columnsLabel: "Columns",
    },
    {
      name: "risks.csv",
      format: "CSV",
      title: "Risks",
      description:
        "One row per risk in a risk taxonomy, with its dimension, lifecycle stages separated by a vertical bar, the ABS top risk tag, and source.",
      rows: plural(countRisks(cw.risk_taxonomies), "row"),
      columns: [...RISKS_COLUMNS],
      columnsLabel: "Columns",
    },
    {
      name: "risk_control_mappings.csv",
      format: "CSV",
      title: "Risk to control mappings",
      description:
        "One row per pair of a risk and a canonical control that mitigates it, with the rationale, confidence, mapping origin, and review status.",
      rows: plural(
        cw.risk_taxonomies.reduce((n, t) => n + t.risks.reduce((k, r) => k + r.mitigating_controls.length, 0), 0),
        "row",
      ),
      columns: [...RISK_CONTROL_MAPPINGS_COLUMNS],
      columnsLabel: "Columns",
    },
  ];

  return (
    <>
      <PageHeader
        title="Downloads"
        intro={`The full dataset behind this explorer, as of ${formatDate(cw.data_as_of)} (schema version ${cw.schema_version}).`}
      />
      <PageBody>

        <ul className="space-y-4" data-testid="download-list">
          {files.map((f) => (
            <li key={f.name} className={cardClass}>
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="max-w-2xl">
                  <h2 className="text-lg font-semibold">
                    {f.title} <span className="font-mono text-sm font-normal text-muted">{f.name}</span>
                  </h2>
                  <p className="mt-1 text-sm">{f.description}</p>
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
          ))}
        </ul>

        <section aria-labelledby="bigquery-heading" className="mt-12 max-w-3xl">
          <h2 id="bigquery-heading" className="text-2xl font-semibold tracking-tight">
            Using the CSV files in BigQuery or Google Sheets
          </h2>
          <div className="prose-block mt-3">
            <p>
              The CSV files load into BigQuery or Google Sheets directly. Column names are in snake_case, each file has a
              header row, and <span className="font-mono text-sm">mappings.csv</span> has exactly one row per mapping.
              Fields that contain commas or line breaks are quoted in the standard way, and the files are UTF-8.
            </p>
            <p>
              In BigQuery, create a table from each file with one header row to skip. Most of these files hold text in
              every column, and BigQuery schema auto-detection cannot recognise a header row in such a file: it names the
              columns string_field_0, string_field_1, and so on. For those files, enter the column names yourself as a
              schema of STRING columns; the first line of each file lists them in order. An example query over the
              mappings table:
            </p>
          </div>
          <pre
            tabIndex={0}
            role="region"
            aria-label="Example BigQuery SQL query"
            className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface p-4 font-mono text-sm leading-relaxed"
            data-testid="sql-example"
          >
            <code>{SQL}</code>
          </pre>
        </section>

        <section aria-labelledby="licence-heading" className="mt-12 max-w-3xl">
          <h2 id="licence-heading" className="text-2xl font-semibold tracking-tight">
            Licence and attribution
          </h2>
          <div className="prose-block mt-3">
            <p>
              The data is licensed under Creative Commons Attribution 4.0 International (CC BY 4.0): you may share and
              adapt it, including commercially, provided that you give credit and indicate any changes. The source code
              is under the MIT licence. The full terms are in the LICENSE and LICENSE-DATA files in the project
              repository.
            </p>
            <p>
              Suggested credit: {AUTHOR_NAME}, {SITE_NAME}, {REPO_URL}, licensed under CC BY 4.0.
            </p>
            <p>
              The framework documents themselves belong to their publishers. This dataset holds paraphrased summaries with
              links to the sources and, for paywalled standards, identifiers, short titles, and our own one-line summaries only.
            </p>
          </div>
        </section>
      </PageBody>
    </>
  );
}
