// Types for the crosswalk dataset. These mirror the JSON Schemas in /schema.
// Any change here must be matched in /schema and recorded in /schema/CHANGELOG.md.

export type RiskTier = "low" | "medium" | "high";
export type Relationship = "equivalent" | "partial" | "broader" | "narrower" | "related";
export type Confidence = "high" | "medium" | "low";
export type ReviewStatus = "unreviewed" | "agreed" | "disputed";
export type FrameworkStatus = "final" | "consultation" | "superseded";
export type FrameworkNature =
  | "regulation"
  | "supervisory-guidance"
  | "voluntary-framework"
  | "standard"
  | "industry-guidance";
export type MappingOrigin = "official" | "analyst";
export type Verification = "primary" | "secondary" | "unverified";

export interface Domain {
  id: string;
  name: string;
  description: string;
}

export interface Control {
  id: string;
  domain: string;
  title: string;
  summary: string;
  risk_tier_applicability: RiskTier[];
  evidence_examples: string[];
  /** Optional. Ids of lifecycle stages at which the control mainly operates (schema 1.1.0). */
  lifecycle_stages?: string[];
}

export interface LifecycleStage {
  id: string;
  number: number;
  name: string;
  description?: string;
  source_url?: string;
}

export interface ControlsFile {
  schema_version: string;
  domains: Domain[];
  lifecycle_stages?: LifecycleStage[];
  controls: Control[];
}

export interface TimelineEntry {
  date: string;
  event: string;
  source_url?: string;
  verification?: "primary" | "secondary";
}

export interface FrameworkMeta {
  id: string;
  name: string;
  short_name: string;
  publisher: string;
  jurisdiction: string;
  version: string;
  status: FrameworkStatus;
  status_note?: string;
  nature: FrameworkNature;
  published_on?: string;
  effective_on?: string;
  source_url: string;
  additional_sources?: { title: string; url: string; kind?: "primary" | "secondary" }[];
  retrieved_on: string;
  content_policy: "paraphrase" | "ids-and-titles-only";
  fsi_lens?: boolean;
  description?: string;
  change_notes?: string[];
  timeline?: TimelineEntry[];
}

export interface RequirementSource {
  id: string;
  ref: string;
  section?: string;
  title: string;
  summary: string;
  source_url?: string;
  verification: Verification;
  notes?: string;
}

export interface FrameworkFile {
  schema_version: string;
  framework: FrameworkMeta;
  requirements: RequirementSource[];
}

export interface MappingSource {
  requirement_id: string;
  control_id: string;
  relationship: Relationship;
  rationale: string;
  confidence: Confidence;
  source_url?: string;
  review_status?: ReviewStatus;
  mapping_origin?: MappingOrigin;
}

/** requirement: the source names this item. section: it names a section. framework: it names the whole framework. */
export type LinkScope = "requirement" | "section" | "framework";

export interface RequirementLinkSource {
  requirement_id: string;
  target_framework_id: string;
  target_ref: string;
  target_scope?: LinkScope;
  target_requirement_ids?: string[];
  relationship?: Relationship;
  rationale?: string;
  confidence?: Confidence;
  mapping_origin: MappingOrigin;
  note?: string;
  source_url?: string;
  source_locator?: string;
  review_status?: ReviewStatus;
}

export interface RiskControlSource {
  control_id: string;
  rationale: string;
  confidence: Confidence;
  mapping_origin?: MappingOrigin;
  review_status?: ReviewStatus;
}

export interface RiskSource {
  id: string;
  dimension: string;
  title: string;
  summary: string;
  lifecycle_stages: string[];
  abs_top_risk: boolean;
  abs_top_risk_note?: string;
  verification: Verification;
  source_url?: string;
  notes?: string;
  mitigating_controls: RiskControlSource[];
}

export interface RiskTaxonomyFile {
  schema_version: string;
  taxonomy: {
    id: string;
    name: string;
    framework_id: string;
    version: string;
    source_url: string;
    source_locator?: string;
    retrieved_on: string;
    description?: string;
    notes?: string[];
    discrepancies?: { topic: string; detail: string; sources?: { title: string; url?: string; statement: string }[] }[];
  };
  dimensions: { id: string; name: string; summary?: string }[];
  risks: RiskSource[];
}

export interface MappingsFile {
  schema_version: string;
  framework_id: string;
  mappings: MappingSource[];
  requirement_links?: RequirementLinkSource[];
  unmapped?: { requirement_id: string; reason: string }[];
}

// ---- Generated bundle (/dist/crosswalk.json)

export interface Framework extends FrameworkMeta {
  fsi_lens: boolean;
  requirement_count: number;
  mapping_count: number;
}

export interface Requirement extends RequirementSource {
  framework_id: string;
  source_url: string;
}

export interface Mapping {
  framework_id: string;
  requirement_id: string;
  control_id: string;
  relationship: Relationship;
  rationale: string;
  confidence: Confidence;
  review_status: ReviewStatus;
  source_url: string;
  /** Resolved; defaults to "analyst" (schema 1.1.0). */
  mapping_origin: MappingOrigin;
}

/** A direct link from one framework's requirement to another framework (schema 1.1.0). */
export interface RequirementLink {
  framework_id: string;
  requirement_id: string;
  target_framework_id: string;
  target_ref: string;
  /** How precise the source's own citation is (schema 1.2.0). */
  target_scope: LinkScope;
  target_requirement_ids: string[];
  relationship?: Relationship;
  rationale?: string;
  confidence?: Confidence;
  mapping_origin: MappingOrigin;
  note?: string;
  source_locator?: string;
  review_status: ReviewStatus;
  source_url: string;
}

export interface RiskControl {
  control_id: string;
  rationale: string;
  confidence: Confidence;
  mapping_origin: MappingOrigin;
  review_status: ReviewStatus;
}

export interface Risk extends Omit<RiskSource, "mitigating_controls" | "source_url"> {
  source_url: string;
  mitigating_controls: RiskControl[];
}

export type RiskDiscrepancy = NonNullable<RiskTaxonomyFile["taxonomy"]["discrepancies"]>[number];

export interface RiskTaxonomy {
  id: string;
  name: string;
  framework_id: string;
  version: string;
  source_url: string;
  source_locator?: string;
  retrieved_on: string;
  description?: string;
  notes: string[];
  discrepancies: RiskDiscrepancy[];
  dimensions: RiskTaxonomyFile["dimensions"];
  risks: Risk[];
}

export interface Crosswalk {
  schema_version: string;
  data_as_of: string;
  domains: Domain[];
  controls: Control[];
  frameworks: Framework[];
  requirements: Requirement[];
  mappings: Mapping[];
  unmapped: { framework_id: string; requirement_id: string; reason: string }[];
  /** Schema 1.1.0 additions. */
  lifecycle_stages: LifecycleStage[];
  requirement_links: RequirementLink[];
  risk_taxonomies: RiskTaxonomy[];
}
