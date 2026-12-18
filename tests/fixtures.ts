// Small inline dataset for unit tests. Synthetic; independent of /data and of the fixture files.
import type { Control, Domain, Framework, Mapping, Requirement } from "@/lib/types";

export const domains: Domain[] = [
  { id: "gov", name: "Governance", description: "Synthetic governance domain." },
  { id: "ops", name: "Operations", description: "Synthetic operations domain." },
  { id: "empty", name: "Empty", description: "A domain with no controls." },
];

const control = (id: string, domain: string, title: string, summary: string): Control => ({
  id,
  domain,
  title,
  summary,
  risk_tier_applicability: ["medium", "high"],
  evidence_examples: ["Synthetic evidence"],
});

export const controls: Control[] = [
  control("C-1", "gov", "Board accountability", "The board is accountable for AI risk."),
  control("C-2", "gov", "AI policy", "An approved policy sets out the rules."),
  control("C-3", "ops", "Use-case inventory", "An inventory lists every AI use case."),
  control("C-4", "ops", "Incident handling", "AI incidents are handled end to end."),
];

const framework = (id: string, fsi_lens: boolean): Framework => ({
  id,
  name: `Framework ${id.toUpperCase()}`,
  short_name: id.toUpperCase(),
  publisher: "Example Authority",
  jurisdiction: "Nowhere",
  version: "1.0",
  status: "final",
  nature: "voluntary-framework",
  source_url: `https://example.com/${id}`,
  retrieved_on: "2026-01-01",
  content_policy: "paraphrase",
  fsi_lens,
  requirement_count: 0,
  mapping_count: 0,
});

export const frameworks: Framework[] = [framework("a", true), framework("b", false), framework("c", true)];

const requirement = (framework_id: string, ref: string, title: string, section?: string): Requirement => ({
  id: `${framework_id}:${ref}`,
  framework_id,
  ref,
  section,
  title,
  summary: `Summary of ${title}.`,
  source_url: `https://example.com/${framework_id}`,
  verification: "primary",
});

export const requirements: Requirement[] = [
  requirement("a", "1", "Board oversight", "Part one"),
  requirement("a", "2", "Policy", "Part one"),
  requirement("a", "3", "Inventory", "Part two"),
  requirement("b", "1", "Accountability and policy", "Alpha"),
  requirement("b", "2", "Inventory and incidents", "Beta"),
  requirement("b", "3", "Incidents"),
  requirement("b", "4", "Definitions", "Alpha"),
  requirement("b", "5", "Context only", "Beta"),
  requirement("b", "6", "Board reporting", "Alpha"),
];

const mapping = (
  framework_id: string,
  ref: string,
  control_id: string,
  relationship: Mapping["relationship"],
): Mapping => ({
  framework_id,
  requirement_id: `${framework_id}:${ref}`,
  control_id,
  relationship,
  rationale: "Synthetic rationale for a unit test.",
  confidence: "medium",
  review_status: "unreviewed",
  source_url: `https://example.com/${framework_id}`,
  mapping_origin: "analyst",
});

// Framework A: C-1 full (equivalent, plus a weaker related), C-2 partial (narrower), C-3 related only, C-4 none.
// Framework B: maps to all four controls.
export const mappings: Mapping[] = [
  mapping("a", "1", "C-1", "related"),
  mapping("a", "1", "C-1", "equivalent"),
  mapping("a", "2", "C-2", "narrower"),
  mapping("a", "3", "C-3", "related"),
  mapping("b", "1", "C-1", "broader"),
  mapping("b", "1", "C-2", "partial"),
  mapping("b", "2", "C-3", "equivalent"),
  mapping("b", "2", "C-4", "partial"),
  mapping("b", "3", "C-4", "equivalent"),
  mapping("b", "5", "C-1", "related"),
  mapping("b", "6", "C-1", "narrower"),
];
