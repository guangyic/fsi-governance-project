// Pure data utilities for the explorer. No I/O and no React: everything here is unit tested.
// The methodology page describes these rules; keep the two in step.
import type {
  Control,
  Domain,
  Framework,
  LifecycleStage,
  Mapping,
  MappingOrigin,
  Relationship,
  Requirement,
  RequirementLink,
  Risk,
  RiskControl,
  RiskTaxonomy,
} from "./types";

// ---------------------------------------------------------------- Coverage

/** 1 = full, 0.5 = partial, 0 = no coverage (which includes "related only"). */
export type Strength = 0 | 0.5 | 1;

/** "related" is shown differently from "none", although both have strength 0. */
export type CoverageLevel = "full" | "partial" | "related" | "none";

export interface CoverageCell {
  level: CoverageLevel;
  strength: Strength;
  /** Number of mappings from the framework to the control, of any relationship type. */
  mapping_count: number;
}

export const NO_COVERAGE: CoverageCell = { level: "none", strength: 0, mapping_count: 0 };

export const COVERAGE_LABEL: Record<CoverageLevel, string> = {
  full: "Full",
  partial: "Partial",
  related: "Related only",
  none: "No mapping",
};

/** `equivalent` and `broader` count as full, `partial` and `narrower` as partial, `related` as nothing. */
export function relationshipStrength(relationship: Relationship): Strength {
  switch (relationship) {
    case "equivalent":
    case "broader":
      return 1;
    case "partial":
    case "narrower":
      return 0.5;
    default:
      return 0;
  }
}

/** Coverage of one control by one framework, given the mappings between the two. */
export function coverageCell(mappings: readonly Pick<Mapping, "relationship">[]): CoverageCell {
  if (mappings.length === 0) return NO_COVERAGE;
  let strength: Strength = 0;
  for (const m of mappings) {
    const s = relationshipStrength(m.relationship);
    if (s > strength) strength = s;
  }
  const level: CoverageLevel = strength === 1 ? "full" : strength === 0.5 ? "partial" : "related";
  return { level, strength, mapping_count: mappings.length };
}

type MappingKey = Pick<Mapping, "framework_id" | "control_id" | "relationship">;

/** framework id -> control id -> coverage cell. Pairs with no mapping are absent. */
export type CoverageIndex = Map<string, Map<string, CoverageCell>>;

export function buildCoverageIndex(mappings: readonly MappingKey[]): CoverageIndex {
  const grouped = new Map<string, Map<string, MappingKey[]>>();
  for (const m of mappings) {
    let byControl = grouped.get(m.framework_id);
    if (!byControl) grouped.set(m.framework_id, (byControl = new Map()));
    const list = byControl.get(m.control_id);
    if (list) list.push(m);
    else byControl.set(m.control_id, [m]);
  }
  const index: CoverageIndex = new Map();
  for (const [fw, byControl] of grouped) {
    const cells = new Map<string, CoverageCell>();
    for (const [control, list] of byControl) cells.set(control, coverageCell(list));
    index.set(fw, cells);
  }
  return index;
}

export function coverageFor(index: CoverageIndex, frameworkId: string, controlId: string): CoverageCell {
  return index.get(frameworkId)?.get(controlId) ?? NO_COVERAGE;
}

export interface CoverageSummary {
  /** Controls in scope. */
  total: number;
  /** Controls with strength above 0. */
  covered: number;
  full: number;
  partial: number;
  related_only: number;
  /** covered / total, as a whole percentage. */
  percent: number;
  /** Mean strength across the controls in scope, as a whole percentage. */
  weighted_percent: number;
}

/** Coverage of a set of controls by one framework. Pass a domain's controls for a per-domain figure. */
export function frameworkCoverage(
  index: CoverageIndex,
  frameworkId: string,
  controls: readonly Pick<Control, "id">[],
): CoverageSummary {
  let full = 0;
  let partial = 0;
  let related_only = 0;
  for (const c of controls) {
    const cell = coverageFor(index, frameworkId, c.id);
    if (cell.level === "full") full++;
    else if (cell.level === "partial") partial++;
    else if (cell.level === "related") related_only++;
  }
  const total = controls.length;
  const covered = full + partial;
  return {
    total,
    covered,
    full,
    partial,
    related_only,
    percent: total === 0 ? 0 : Math.round((covered / total) * 100),
    weighted_percent: total === 0 ? 0 : Math.round(((full + partial * 0.5) / total) * 100),
  };
}

export function domainCoverage(
  index: CoverageIndex,
  frameworkId: string,
  controls: readonly Pick<Control, "id" | "domain">[],
  domainId: string,
): CoverageSummary {
  return frameworkCoverage(index, frameworkId, controlsInDomain(controls, domainId));
}

// ---------------------------------------------------------------- Gap analysis

export type GapStatus = "covered" | "partly-covered" | "gap" | "not-assessed";

export const GAP_STATUS_LABEL: Record<GapStatus, string> = {
  gap: "Gap",
  "partly-covered": "Partly covered",
  covered: "Covered",
  "not-assessed": "Not assessed",
};

export interface GapControl {
  control_id: string;
  /** How the target requirement relates to the control. */
  target_relationship: Relationship;
  /** How strongly the baseline framework covers the control. */
  baseline: CoverageCell;
}

export interface GapResult<R> {
  requirement: R;
  status: GapStatus;
  /** Controls the requirement maps to with a relationship other than `related`. */
  controls: GapControl[];
}

export type GapSummary = Record<GapStatus, number> & { total: number };

export interface GapAnalysis<R> {
  results: GapResult<R>[];
  summary: GapSummary;
}

export interface GapInput<R> {
  requirements: readonly R[];
  mappings: readonly (MappingKey & Pick<Mapping, "requirement_id">)[];
}

/**
 * For each requirement of the target framework, take the controls it maps to with a relationship
 * other than `related`, and look at how strongly the baseline framework covers those controls.
 *
 * - covered: the baseline has full strength on all of them, and the requirement is `equivalent` or
 *   `narrower` to each, so that meeting the control would meet the requirement
 * - partly-covered: the baseline has strength above 0 on at least one, but the test above fails. A
 *   requirement that is `broader` or `partial` to a control asks for something the control lacks,
 *   so it is never more than partly covered through that control
 * - gap: the baseline has no strength on any of them
 * - not-assessed: the requirement has no such controls (unmapped, or related only)
 */
export function gapAnalysis<R extends Pick<Requirement, "id" | "framework_id">>(
  data: GapInput<R>,
  baselineId: string,
  targetId: string,
): GapAnalysis<R> {
  const index = buildCoverageIndex(data.mappings.filter((m) => m.framework_id === baselineId));
  const byRequirement = new Map<string, GapControl[]>();
  for (const m of data.mappings) {
    if (m.framework_id !== targetId || m.relationship === "related") continue;
    const list = byRequirement.get(m.requirement_id) ?? [];
    if (!list.some((c) => c.control_id === m.control_id)) {
      list.push({
        control_id: m.control_id,
        target_relationship: m.relationship,
        baseline: coverageFor(index, baselineId, m.control_id),
      });
    }
    byRequirement.set(m.requirement_id, list);
  }

  const summary: GapSummary = { covered: 0, "partly-covered": 0, gap: 0, "not-assessed": 0, total: 0 };
  const results: GapResult<R>[] = [];
  for (const requirement of data.requirements) {
    if (requirement.framework_id !== targetId) continue;
    const controls = byRequirement.get(requirement.id) ?? [];
    let status: GapStatus;
    if (controls.length === 0) status = "not-assessed";
    else if (controls.every((c) => c.baseline.strength === 1 && (c.target_relationship === "equivalent" || c.target_relationship === "narrower")))
      status = "covered";
    else if (controls.some((c) => c.baseline.strength > 0)) status = "partly-covered";
    else status = "gap";
    summary[status]++;
    summary.total++;
    results.push({ requirement, status, controls });
  }
  return { results, summary };
}

// ---------------------------------------------------------------- Lookups and filters

export function getFramework<F extends Pick<Framework, "id">>(frameworks: readonly F[], id: string): F | undefined {
  return frameworks.find((f) => f.id === id);
}

export function getControl<C extends Pick<Control, "id">>(controls: readonly C[], id: string): C | undefined {
  return controls.find((c) => c.id === id);
}

export function requirementsForFramework<R extends Pick<Requirement, "framework_id">>(
  requirements: readonly R[],
  frameworkId: string,
): R[] {
  return requirements.filter((r) => r.framework_id === frameworkId);
}

export function mappingsForFramework<M extends Pick<Mapping, "framework_id">>(
  mappings: readonly M[],
  frameworkId: string,
): M[] {
  return mappings.filter((m) => m.framework_id === frameworkId);
}

export function mappingsForControl<M extends Pick<Mapping, "control_id">>(mappings: readonly M[], controlId: string): M[] {
  return mappings.filter((m) => m.control_id === controlId);
}

export function mappingsForRequirement<M extends Pick<Mapping, "requirement_id">>(
  mappings: readonly M[],
  requirementId: string,
): M[] {
  return mappings.filter((m) => m.requirement_id === requirementId);
}

export function controlsInDomain<C extends Pick<Control, "domain">>(controls: readonly C[], domainId: string): C[] {
  return controls.filter((c) => c.domain === domainId);
}

export interface DomainGroup<C> {
  domain: Domain;
  controls: C[];
}

/** Groups controls under their domains, in domain order. Domains with no controls are left out. */
export function groupControlsByDomain<C extends Pick<Control, "domain">>(
  domains: readonly Domain[],
  controls: readonly C[],
): DomainGroup<C>[] {
  return domains
    .map((domain) => ({ domain, controls: controlsInDomain(controls, domain.id) }))
    .filter((g) => g.controls.length > 0);
}

/** Groups mappings by framework, in the order of `frameworks`. Frameworks with no mappings are left out. */
export function groupMappingsByFramework<F extends Pick<Framework, "id">, M extends Pick<Mapping, "framework_id">>(
  frameworks: readonly F[],
  mappings: readonly M[],
): { framework: F; mappings: M[] }[] {
  return frameworks
    .map((framework) => ({ framework, mappings: mappingsForFramework(mappings, framework.id) }))
    .filter((g) => g.mappings.length > 0);
}

/** The frameworks flagged for the FSI lens. Driven by the data, not by a fixed list. */
export function fsiLensFrameworks<F extends Pick<Framework, "fsi_lens">>(frameworks: readonly F[]): F[] {
  return frameworks.filter((f) => f.fsi_lens);
}

export function applyLens<F extends Pick<Framework, "fsi_lens">>(frameworks: readonly F[], lensOn: boolean): F[] {
  return lensOn ? fsiLensFrameworks(frameworks) : [...frameworks];
}

export const UNGROUPED_SECTION = "General";

export interface SectionGroup<R> {
  section: string;
  requirements: R[];
}

/** Groups requirements by `section`, keeping first-seen order. Requirements without one go under "General". */
export function groupRequirementsBySection<R extends Pick<Requirement, "section">>(
  requirements: readonly R[],
): SectionGroup<R>[] {
  const groups = new Map<string, R[]>();
  for (const r of requirements) {
    const key = r.section?.trim() || UNGROUPED_SECTION;
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }
  return [...groups].map(([section, list]) => ({ section, requirements: list }));
}

// ---------------------------------------------------------------- Mapping origin

/** "all" shows everything; otherwise only items whose origin matches. */
export type OriginFilter = "all" | MappingOrigin;

export const ORIGIN_FILTERS: OriginFilter[] = ["all", "official", "analyst"];

/** Reads an origin filter from a query string value. Anything unknown means "all". */
export function parseOriginFilter(value: string | null | undefined): OriginFilter {
  return value === "official" || value === "analyst" ? value : "all";
}

export function filterByOrigin<T extends { mapping_origin: MappingOrigin }>(items: readonly T[], origin: OriginFilter): T[] {
  return origin === "all" ? [...items] : items.filter((i) => i.mapping_origin === origin);
}

export function countByOrigin(items: readonly { mapping_origin: MappingOrigin }[]): Record<OriginFilter, number> {
  const official = items.filter((i) => i.mapping_origin === "official").length;
  return { all: items.length, official, analyst: items.length - official };
}

// ---------------------------------------------------------------- Requirement links

/** Links that start from a requirement of the framework. */
export function outgoingLinks<L extends Pick<RequirementLink, "framework_id">>(links: readonly L[], frameworkId: string): L[] {
  return links.filter((l) => l.framework_id === frameworkId);
}

/** Links from other frameworks that point at the framework. */
export function incomingLinks<L extends Pick<RequirementLink, "target_framework_id">>(
  links: readonly L[],
  frameworkId: string,
): L[] {
  return links.filter((l) => l.target_framework_id === frameworkId);
}

export function linksForRequirement<L extends Pick<RequirementLink, "requirement_id">>(
  links: readonly L[],
  requirementId: string,
): L[] {
  return links.filter((l) => l.requirement_id === requirementId);
}

// ---------------------------------------------------------------- Lifecycle stages

/**
 * Reads the `stage` query parameter: a comma-separated list of stage ids.
 * Unknown ids are dropped, duplicates are removed, and the result follows the order of `stages`.
 */
export function parseStages(value: string | null | undefined, stages: readonly Pick<LifecycleStage, "id">[]): string[] {
  const wanted = new Set((value ?? "").split(",").map((v) => v.trim()).filter(Boolean));
  return stages.filter((s) => wanted.has(s.id)).map((s) => s.id);
}

/** Adds the stage if it is absent and removes it if present. Returns the new `stage` parameter, or null when empty. */
export function toggleStage(
  selected: readonly string[],
  stageId: string,
  stages: readonly Pick<LifecycleStage, "id">[],
): string | null {
  const next = new Set(selected);
  if (next.has(stageId)) next.delete(stageId);
  else next.add(stageId);
  const ordered = stages.filter((s) => next.has(s.id)).map((s) => s.id);
  return ordered.length ? ordered.join(",") : null;
}

/**
 * With no stage selected, everything matches. With one or more selected, an item matches when it is
 * tagged with at least one of them. Items without tags are "not stage specific" and never match a filter.
 */
export function matchesStages(item: { lifecycle_stages?: readonly string[] }, selected: readonly string[]): boolean {
  if (selected.length === 0) return true;
  return (item.lifecycle_stages ?? []).some((s) => selected.includes(s));
}

export function filterByStages<T extends { lifecycle_stages?: readonly string[] }>(
  items: readonly T[],
  selected: readonly string[],
): T[] {
  return items.filter((i) => matchesStages(i, selected));
}

/** Resolves stage ids to stages, in stage order. Unknown ids are dropped. */
export function resolveStages<S extends Pick<LifecycleStage, "id">>(
  ids: readonly string[] | undefined,
  stages: readonly S[],
): S[] {
  return stages.filter((s) => (ids ?? []).includes(s.id));
}

// ---------------------------------------------------------------- Risk taxonomies

export interface RiskFilter {
  /** Dimension id, or "" for all. */
  dimension?: string;
  topOnly?: boolean;
  stages?: readonly string[];
}

export function filterRisks<R extends Pick<Risk, "dimension" | "abs_top_risk" | "lifecycle_stages">>(
  risks: readonly R[],
  filter: RiskFilter,
): R[] {
  return risks.filter(
    (r) =>
      (!filter.dimension || r.dimension === filter.dimension) &&
      (!filter.topOnly || r.abs_top_risk) &&
      matchesStages(r, filter.stages ?? []),
  );
}

/** Groups risks under the taxonomy's dimensions, in dimension order. Dimensions with no risks are left out. */
export function groupRisksByDimension<R extends Pick<Risk, "dimension">>(
  dimensions: RiskTaxonomy["dimensions"],
  risks: readonly R[],
): { dimension: RiskTaxonomy["dimensions"][number]; risks: R[] }[] {
  return dimensions
    .map((dimension) => ({ dimension, risks: risks.filter((r) => r.dimension === dimension.id) }))
    .filter((g) => g.risks.length > 0);
}

export interface RiskForControl {
  taxonomy: Pick<RiskTaxonomy, "id" | "name">;
  risk: Risk;
  link: RiskControl;
}

/** Every risk, in any taxonomy, that lists the control as a mitigating control. */
export function risksForControl(taxonomies: readonly RiskTaxonomy[], controlId: string): RiskForControl[] {
  const out: RiskForControl[] = [];
  for (const t of taxonomies) {
    for (const risk of t.risks) {
      const link = risk.mitigating_controls.find((c) => c.control_id === controlId);
      if (link) out.push({ taxonomy: { id: t.id, name: t.name }, risk, link });
    }
  }
  return out;
}

export function countRisks(taxonomies: readonly Pick<RiskTaxonomy, "risks">[]): number {
  return taxonomies.reduce((n, t) => n + t.risks.length, 0);
}

// ---------------------------------------------------------------- Text search

export function normaliseText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * True when every whitespace-separated term of the query appears somewhere in the fields.
 * Case and accents are ignored. An empty query matches everything.
 */
export function matchesQuery(query: string, fields: readonly (string | undefined)[]): boolean {
  const terms = normaliseText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normaliseText(fields.filter(Boolean).join(" \n "));
  return terms.every((t) => haystack.includes(t));
}

export function searchControls<C extends Pick<Control, "id" | "title" | "summary">>(
  controls: readonly C[],
  query: string,
): C[] {
  return controls.filter((c) => matchesQuery(query, [c.id, c.title, c.summary]));
}

export function searchRequirements<R extends Pick<Requirement, "ref" | "title" | "summary" | "section">>(
  requirements: readonly R[],
  query: string,
): R[] {
  return requirements.filter((r) => matchesQuery(query, [r.ref, r.title, r.summary, r.section]));
}

// ---------------------------------------------------------------- Formatting

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "2026-12-18" -> "18 December 2026". Anything that is not an ISO date is returned unchanged. */
export function formatDate(iso: string | undefined): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(iso);
  if (!m) return iso;
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return iso;
  return m[3] ? `${Number(m[3])} ${month} ${m[1]}` : `${month} ${m[1]}`;
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** Stable fragment id for a requirement or framework id, safe for use in a URL hash. */
export function anchorId(prefix: string, id: string): string {
  return `${prefix}-${id.replace(/[^A-Za-z0-9_-]+/g, "-")}`;
}
