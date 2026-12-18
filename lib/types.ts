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
}

export interface ControlsFile {
  schema_version: string;
  domains: Domain[];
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
}

export interface MappingsFile {
  schema_version: string;
  framework_id: string;
  mappings: MappingSource[];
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
}
