// The data dictionary for the published files.
//
// Each table below is typed against the column list that lib/build-crosswalk.ts writes, so a column
// that is added, renamed, or removed there fails the type check until it is described here. Allowed
// values are read from the JSON Schemas in /schema, so they cannot drift from the validator.
//
// Imports are relative, not "@/", so that the end-to-end tests can import this file too.
import {
  CONTROLS_COLUMNS,
  FRAMEWORKS_COLUMNS,
  MAPPINGS_COLUMNS,
  REQUIREMENTS_COLUMNS,
  REQUIREMENT_LINKS_COLUMNS,
  RISKS_COLUMNS,
  RISK_CONTROL_MAPPINGS_COLUMNS,
} from "../../lib/build-crosswalk";
import type { Crosswalk } from "../../lib/types";
import controlsSchema from "../../schema/canonical-controls.schema.json";
import frameworkSchema from "../../schema/framework.schema.json";
import mappingsSchema from "../../schema/mappings.schema.json";

/** BigQuery Standard SQL type to load the column as. */
export type ColumnType = "STRING" | "BOOL" | "INT64" | "DATE";

export interface ColumnDoc {
  type: ColumnType;
  text: string;
  /** Allowed values, where the schema fixes them. */
  values?: readonly string[];
  /** True if the column holds several values separated by " | ". */
  multi?: boolean;
  /** Where the column joins to, for example "frameworks.framework_id". */
  joins?: string;
}

type Docs<C extends readonly string[]> = { [K in C[number]]: ColumnDoc };

const mappingProps = mappingsSchema.properties.mappings.items.properties;
const linkProps = mappingsSchema.properties.requirement_links.items.properties;
const fwProps = frameworkSchema.properties.framework.properties;
const reqProps = frameworkSchema.properties.requirements.items.properties;

export const ENUMS = {
  relationship: mappingProps.relationship.enum,
  confidence: mappingProps.confidence.enum,
  review_status: mappingProps.review_status.enum,
  mapping_origin: mappingProps.mapping_origin.enum,
  target_scope: linkProps.target_scope.enum,
  status: fwProps.status.enum,
  nature: fwProps.nature.enum,
  content_policy: fwProps.content_policy.enum,
  verification: reqProps.verification.enum,
  risk_tier: controlsSchema.$defs.control.properties.risk_tier_applicability.items.enum,
} as const;

/** Separator used inside a CSV cell that holds several values. */
export const MULTI_SEPARATOR = " | ";

const MAPPINGS: Docs<typeof MAPPINGS_COLUMNS> = {
  framework_id: { type: "STRING", text: "Id of the framework, for example mas-airg.", joins: "frameworks.framework_id" },
  framework_name: { type: "STRING", text: "Full name of the framework, repeated on every row." },
  framework_version: { type: "STRING", text: "Version or edition of the framework, as the publisher states it." },
  framework_status: { type: "STRING", text: "Status of the framework.", values: ENUMS.status },
  requirement_id: {
    type: "STRING",
    text: "Id of the requirement: the framework id, a colon, and a slug of the reference. Unique across all frameworks.",
    joins: "requirements.requirement_id",
  },
  requirement_ref: { type: "STRING", text: "The citation as the source uses it, for example Art. 14 or GOVERN 1.1." },
  requirement_title: { type: "STRING", text: "Short title of the requirement." },
  control_id: {
    type: "STRING",
    text: "Id of the canonical control, for example CC-INV-01.",
    joins: "canonical_controls.control_id",
  },
  control_title: { type: "STRING", text: "Title of the canonical control, repeated on every row." },
  control_domain: { type: "STRING", text: "Name of the control's domain, repeated on every row." },
  relationship: {
    type: "STRING",
    text: 'How the requirement relates to the control, read as "the requirement is ... the control". Related does not count as coverage.',
    values: ENUMS.relationship,
  },
  confidence: { type: "STRING", text: "How firmly the source supports the relationship.", values: ENUMS.confidence },
  review_status: { type: "STRING", text: "Outcome of the independent review.", values: ENUMS.review_status },
  rationale: { type: "STRING", text: "One sentence, 20 to 400 characters, that says why the relationship type fits." },
  requirement_verification: {
    type: "STRING",
    text: "How the requirement itself was checked when it was drafted.",
    values: ENUMS.verification,
  },
  source_url: {
    type: "STRING",
    text: "Link to the source for this mapping: a deep link where one exists, otherwise the requirement's or the framework's source.",
  },
  retrieved_on: { type: "DATE", text: "Date the framework's source was last retrieved and checked." },
  mapping_origin: {
    type: "STRING",
    text: "Who made the mapping: the framework's own authors (official) or this project (analyst).",
    values: ENUMS.mapping_origin,
  },
};

const CONTROLS: Docs<typeof CONTROLS_COLUMNS> = {
  control_id: {
    type: "STRING",
    text: "Stable id of the control: CC, a three or four letter code, and two digits. Never renumbered or reused.",
  },
  domain_id: { type: "STRING", text: "Id of the control's domain, for example governance." },
  domain_name: { type: "STRING", text: "Name of the control's domain." },
  title: { type: "STRING", text: "Short title of the control, 3 to 90 characters." },
  summary: { type: "STRING", text: "What the control is, 20 to 500 characters." },
  applies_low: { type: "BOOL", text: "true if the control is normally expected for a low risk AI use case." },
  applies_medium: { type: "BOOL", text: "true if the control is normally expected for a medium risk AI use case." },
  applies_high: {
    type: "BOOL",
    text: "true if the control is normally expected for a high risk AI use case. The three-tier scale is illustrative.",
  },
  evidence_examples: {
    type: "STRING",
    text: "Synthetic examples of artefacts that would evidence the control.",
    multi: true,
  },
  lifecycle_stages: {
    type: "STRING",
    text: "Ids of the lifecycle stages at which the control mainly operates. Empty for enterprise-level controls.",
    multi: true,
  },
};

const FRAMEWORKS: Docs<typeof FRAMEWORKS_COLUMNS> = {
  framework_id: { type: "STRING", text: "Id of the framework, for example mas-airg." },
  name: { type: "STRING", text: "Full name of the framework." },
  short_name: { type: "STRING", text: "Short name used in tables, at most 30 characters." },
  publisher: { type: "STRING", text: "Who publishes the framework." },
  jurisdiction: { type: "STRING", text: "For example Singapore, European Union, or International." },
  version: { type: "STRING", text: "Version or edition, as the publisher states it." },
  status: { type: "STRING", text: "Status of the framework.", values: ENUMS.status },
  status_note: { type: "STRING", text: "Plain-language note on the status, for example consultation history." },
  nature: { type: "STRING", text: "What kind of instrument the framework is.", values: ENUMS.nature },
  published_on: { type: "DATE", text: "Publication date, where recorded." },
  effective_on: { type: "DATE", text: "Date the framework takes effect, where recorded. Often empty." },
  content_policy: {
    type: "STRING",
    text: "How much of the source the dataset holds: paraphrased summaries, or only ids, short titles, and one-line summaries for a paywalled source.",
    values: ENUMS.content_policy,
  },
  fsi_lens: { type: "BOOL", text: "true if the framework is part of the Singapore core 5 preset." },
  requirement_count: { type: "INT64", text: "Number of requirements modelled for the framework." },
  mapping_count: { type: "INT64", text: "Number of mappings from its requirements to canonical controls." },
  source_url: { type: "STRING", text: "Official source of the framework." },
  retrieved_on: { type: "DATE", text: "Date the source was last retrieved and checked." },
};

const REQUIREMENTS: Docs<typeof REQUIREMENTS_COLUMNS> = {
  requirement_id: {
    type: "STRING",
    text: "Id of the requirement: the framework id, a colon, and a slug of the reference. Unique across all frameworks.",
  },
  framework_id: { type: "STRING", text: "Id of the framework.", joins: "frameworks.framework_id" },
  ref: { type: "STRING", text: "The citation as the source uses it, for example Art. 14 or para 4.10 to 4.13." },
  section: { type: "STRING", text: "Grouping within the framework, for example a function, chapter, or pillar." },
  title: { type: "STRING", text: "Short title of the requirement." },
  summary: {
    type: "STRING",
    text: "This project's paraphrase of the requirement. For a paywalled source, a one-line summary only.",
  },
  verification: { type: "STRING", text: "How the requirement was checked.", values: ENUMS.verification },
  source_url: { type: "STRING", text: "Deep link to the requirement where one exists, otherwise the framework's source." },
};

const REQUIREMENT_LINKS: Docs<typeof REQUIREMENT_LINKS_COLUMNS> = {
  framework_id: { type: "STRING", text: "Id of the framework the link starts from.", joins: "frameworks.framework_id" },
  requirement_id: { type: "STRING", text: "Id of the requirement the link starts from.", joins: "requirements.requirement_id" },
  requirement_ref: { type: "STRING", text: "Citation of that requirement." },
  requirement_title: { type: "STRING", text: "Title of that requirement." },
  target_framework_id: { type: "STRING", text: "Id of the framework the link points to.", joins: "frameworks.framework_id" },
  target_ref: {
    type: "STRING",
    text: "Citation in the target framework, as it stands in the target's current version.",
  },
  target_scope: {
    type: "STRING",
    text: "How precise the source's own citation is: one requirement, a whole section, or the whole framework.",
    values: ENUMS.target_scope,
  },
  target_requirement_ids: {
    type: "STRING",
    text: "Ids of the modelled requirements that fall under the target citation.",
    multi: true,
    joins: "requirements.requirement_id",
  },
  relationship: {
    type: "STRING",
    text: "Relationship type, where the source characterises the link. Often empty.",
    values: ENUMS.relationship,
  },
  confidence: { type: "STRING", text: "Confidence level, where one is recorded. Often empty.", values: ENUMS.confidence },
  mapping_origin: { type: "STRING", text: "Who made the link.", values: ENUMS.mapping_origin },
  review_status: { type: "STRING", text: "Outcome of the independent review.", values: ENUMS.review_status },
  rationale: { type: "STRING", text: "Reason for the link, where one is recorded." },
  note: {
    type: "STRING",
    text: "Note on the link, for example the reference the source used for an earlier version of the target.",
  },
  source_locator: { type: "STRING", text: "Where in the source the link is published, for example an appendix." },
  source_url: { type: "STRING", text: "Link to the source of the link." },
  retrieved_on: { type: "DATE", text: "Date the source framework was last retrieved and checked." },
};

const RISKS: Docs<typeof RISKS_COLUMNS> = {
  taxonomy_id: { type: "STRING", text: "Id of the risk taxonomy, for example mindforge." },
  risk_id: { type: "STRING", text: "Stable id of the risk within the taxonomy." },
  dimension_id: { type: "STRING", text: "Id of the taxonomy's dimension that the risk belongs to." },
  dimension_name: { type: "STRING", text: "Name of that dimension, as the source gives it." },
  title: { type: "STRING", text: "Short title of the risk." },
  summary: { type: "STRING", text: "This project's paraphrase of the risk." },
  lifecycle_stages: { type: "STRING", text: "Ids of the lifecycle stages the source tags the risk with.", multi: true },
  abs_top_risk: {
    type: "BOOL",
    text: "true if the source marks the risk as a top risk identified by the Association of Banks in Singapore.",
  },
  abs_top_risk_note: { type: "STRING", text: "Set where the source documents disagree on that tag for this risk." },
  verification: { type: "STRING", text: "How the risk was checked.", values: ENUMS.verification },
  source_url: { type: "STRING", text: "Link to the source of the risk." },
  retrieved_on: { type: "DATE", text: "Date the taxonomy's source was last retrieved and checked." },
};

const RISK_CONTROL_MAPPINGS: Docs<typeof RISK_CONTROL_MAPPINGS_COLUMNS> = {
  taxonomy_id: { type: "STRING", text: "Id of the risk taxonomy." },
  risk_id: { type: "STRING", text: "Id of the risk.", joins: "risks.risk_id" },
  risk_title: { type: "STRING", text: "Title of the risk, repeated on every row." },
  control_id: { type: "STRING", text: "Id of a canonical control that mitigates the risk.", joins: "canonical_controls.control_id" },
  control_title: { type: "STRING", text: "Title of that control, repeated on every row." },
  rationale: { type: "STRING", text: "One sentence on why the control mitigates the risk." },
  confidence: { type: "STRING", text: "How firmly the source supports the link.", values: ENUMS.confidence },
  mapping_origin: { type: "STRING", text: "Who made the link.", values: ENUMS.mapping_origin },
  review_status: { type: "STRING", text: "Outcome of the independent review.", values: ENUMS.review_status },
};

export interface CsvFileDoc {
  name: string;
  table: string;
  rowIs: string;
  /** Columns that together identify a row. */
  key: readonly string[];
  columns: readonly string[];
  docs: Record<string, ColumnDoc>;
}

/** Every CSV file, in the order they are listed on the page. */
export const CSV_FILES: readonly CsvFileDoc[] = [
  {
    name: "mappings.csv",
    table: "mappings",
    rowIs: "mapping from a requirement to a canonical control",
    key: ["requirement_id", "control_id"],
    columns: MAPPINGS_COLUMNS,
    docs: MAPPINGS,
  },
  {
    name: "canonical_controls.csv",
    table: "canonical_controls",
    rowIs: "canonical control",
    key: ["control_id"],
    columns: CONTROLS_COLUMNS,
    docs: CONTROLS,
  },
  {
    name: "frameworks.csv",
    table: "frameworks",
    rowIs: "framework",
    key: ["framework_id"],
    columns: FRAMEWORKS_COLUMNS,
    docs: FRAMEWORKS,
  },
  {
    name: "requirements.csv",
    table: "requirements",
    rowIs: "framework requirement",
    key: ["requirement_id"],
    columns: REQUIREMENTS_COLUMNS,
    docs: REQUIREMENTS,
  },
  {
    name: "requirement_links.csv",
    table: "requirement_links",
    rowIs: "link from a requirement to another framework",
    key: ["requirement_id", "target_framework_id", "target_ref"],
    columns: REQUIREMENT_LINKS_COLUMNS,
    docs: REQUIREMENT_LINKS,
  },
  {
    name: "risks.csv",
    table: "risks",
    rowIs: "risk in a risk taxonomy",
    key: ["taxonomy_id", "risk_id"],
    columns: RISKS_COLUMNS,
    docs: RISKS,
  },
  {
    name: "risk_control_mappings.csv",
    table: "risk_control_mappings",
    rowIs: "pair of a risk and a control that mitigates it",
    key: ["taxonomy_id", "risk_id", "control_id"],
    columns: RISK_CONTROL_MAPPINGS_COLUMNS,
    docs: RISK_CONTROL_MAPPINGS,
  },
];

export function csvFile(name: string): CsvFileDoc {
  const f = CSV_FILES.find((x) => x.name === name);
  if (!f) throw new Error(`No data dictionary for ${name}`);
  return f;
}

/** A schema for the bq command line tool, for example "control_id:STRING,applies_low:BOOL". */
export function bqSchema(file: CsvFileDoc): string {
  return file.columns.map((c) => `${c}:${file.docs[c].type}`).join(",");
}

/** Spreadsheet column letter of a column, counting from A. */
export function columnLetter(file: CsvFileDoc, column: string): string {
  let n = file.columns.indexOf(column) + 1;
  if (n === 0) throw new Error(`${file.name} has no column ${column}`);
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** The top-level keys of crosswalk.json. Typed against the bundle, so a new key must be described here. */
export const JSON_KEYS: { [K in keyof Crosswalk]: string } = {
  schema_version: "Version of the schema the bundle follows, for example 1.2.0.",
  data_as_of: "The latest retrieval date across all frameworks.",
  domains: "The control domains: id, name, and description. Descriptions appear only here.",
  controls:
    "The canonical controls. Risk tiers, evidence examples, and lifecycle stages are arrays here, not columns or separated text.",
  frameworks:
    "The frameworks, with everything in frameworks.csv plus description, change notes, timeline, and further sources.",
  requirements: "The requirements, with everything in requirements.csv plus any notes.",
  mappings: "The mappings to canonical controls, one object per mapping, without the repeated names.",
  unmapped: "Requirements that deliberately map to no control, each with the reason. Appears only here.",
  lifecycle_stages: "The lifecycle stages: id, number, name, and description. The stage ids used in the CSV files are defined here.",
  requirement_links: "The links between frameworks, with target requirement ids as an array.",
  risk_taxonomies:
    "Each risk taxonomy with its dimensions, notes, recorded source discrepancies, and risks, each risk with its mitigating controls.",
};
