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

// ---------------------------------------------------------------- Computed views (additive)
// These helpers build on the functions above and never change their results.

export interface ControlAgreement {
  /** Frameworks whose coverage level for the control is Full or Partial. "Related only" does not count. */
  covering: number;
  /** Frameworks considered: the number passed in. */
  total: number;
}

/** How many of `frameworks` cover the control at Full or Partial level, using `coverageFor`. */
export function controlAgreement(
  index: CoverageIndex,
  frameworks: readonly Pick<Framework, "id">[],
  controlId: string,
): ControlAgreement {
  let covering = 0;
  for (const f of frameworks) if (coverageFor(index, f.id, controlId).strength > 0) covering++;
  return { covering, total: frameworks.length };
}

/** Sort orders for control lists, kept in the `sort` query parameter. "library" is the default. */
export type ControlSort = "library" | "most-agreed" | "least-covered";

export const SORT_PARAM = "sort";

export const CONTROL_SORTS: readonly { value: ControlSort; label: string }[] = [
  { value: "library", label: "Library order" },
  { value: "most-agreed", label: "Most agreed first" },
  { value: "least-covered", label: "Least covered first" },
];

/** Reads a sort order from a query string value. Anything unknown means "library". */
export function parseControlSort(value: string | null | undefined): ControlSort {
  return value === "most-agreed" || value === "least-covered" ? value : "library";
}

/**
 * Orders controls by `controlAgreement`: "most-agreed" puts the highest `covering` first,
 * "least-covered" the lowest. Ties, and "library", keep the input order. Returns a new array.
 */
export function sortControlsByAgreement<C extends Pick<Control, "id">>(
  controls: readonly C[],
  index: CoverageIndex,
  frameworks: readonly Pick<Framework, "id">[],
  sort: ControlSort,
): C[] {
  if (sort === "library") return [...controls];
  const covering = new Map(controls.map((c) => [c.id, controlAgreement(index, frameworks, c.id).covering]));
  const sign = sort === "most-agreed" ? -1 : 1;
  return controls
    .map((c, i) => ({ c, i }))
    .sort((a, b) => sign * (covering.get(a.c.id)! - covering.get(b.c.id)!) || a.i - b.i)
    .map(({ c }) => c);
}

/** One control that the target framework calls for, with how the baseline covers it. */
export interface GapControlSummaryItem {
  control_id: string;
  /** The baseline framework's coverage of the control. */
  baseline: CoverageCell;
  /** The target relationships to the control, as `gapAnalysis` records them, without duplicates. */
  target_relationships: Relationship[];
  /** Target requirements that call for the control, in requirement order. */
  requirement_ids: string[];
}

export interface GapControlSummary {
  /** The baseline has no counted mapping (strength 0, which includes "related only"). */
  not_covered: GapControlSummaryItem[];
  /**
   * The baseline covers the control at strength 0.5, or at strength 1 while at least one target
   * requirement is `broader` or `partial` to it, which the gap rule never counts as covered.
   */
  covered_in_part: GapControlSummaryItem[];
  /** The baseline covers the control at strength 1 and every target relationship is `equivalent` or `narrower`. */
  covered: GapControlSummaryItem[];
}

/**
 * The control-level view of a gap analysis. "Calls for" uses exactly the definition in `gapAnalysis`:
 * the controls in each target requirement's `controls` list (relationship other than `related`, first
 * mapping per requirement and control). It reads those lists from `gapAnalysis` itself, so the two can
 * never disagree. Lists follow the order of `controlOrder` when given (pass the control library),
 * otherwise first appearance.
 */
export function gapControlSummary<R extends Pick<Requirement, "id" | "framework_id">>(
  data: GapInput<R>,
  baselineId: string,
  targetId: string,
  controlOrder?: readonly Pick<Control, "id">[],
): GapControlSummary {
  const { results } = gapAnalysis(data, baselineId, targetId);
  const byControl = new Map<string, GapControlSummaryItem>();
  for (const result of results) {
    for (const c of result.controls) {
      let item = byControl.get(c.control_id);
      if (!item) {
        item = { control_id: c.control_id, baseline: c.baseline, target_relationships: [], requirement_ids: [] };
        byControl.set(c.control_id, item);
      }
      if (!item.target_relationships.includes(c.target_relationship)) item.target_relationships.push(c.target_relationship);
      if (!item.requirement_ids.includes(result.requirement.id)) item.requirement_ids.push(result.requirement.id);
    }
  }
  let items = [...byControl.values()];
  if (controlOrder) {
    const position = new Map(controlOrder.map((c, i) => [c.id, i]));
    const at = (id: string) => position.get(id) ?? Number.MAX_SAFE_INTEGER;
    items = items.map((item, i) => ({ item, i })).sort((a, b) => at(a.item.control_id) - at(b.item.control_id) || a.i - b.i).map(({ item }) => item);
  }
  const summary: GapControlSummary = { not_covered: [], covered_in_part: [], covered: [] };
  for (const item of items) {
    if (item.baseline.strength === 0) summary.not_covered.push(item);
    else if (item.baseline.strength === 1 && item.target_relationships.every((r) => r === "equivalent" || r === "narrower"))
      summary.covered.push(item);
    else summary.covered_in_part.push(item);
  }
  return summary;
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

/**
 * Hyphens and dashes count as spaces, so "third-party" finds "Third Party" and ids such as
 * CC-GOV-01 still match, as long as both the query and the fields are loosened the same way.
 */
export function loosenText(value: string): string {
  return value.replace(/[-\u2010-\u2013]/g, " ");
}

/** A searchable item prepared once: normalised, loosened haystack plus its distinct words. */
export interface SearchIndex {
  text: string;
  words: readonly string[];
}

/** Words shorter than this are left out of the index used for close matching. */
const MIN_INDEX_WORD = 3;
/** Query terms shorter than this, or with a digit in them, must match exactly. */
const MIN_CLOSE_TERM = 4;

export function buildSearchIndex(fields: readonly (string | undefined)[]): SearchIndex {
  const text = loosenText(normaliseText(fields.filter(Boolean).join(" \n ")));
  const words = new Set<string>();
  for (const word of text.match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (word.length >= MIN_INDEX_WORD) words.add(word);
  }
  return { text, words: [...words] };
}

function queryTerms(query: string): string[] {
  return loosenText(normaliseText(query)).split(/\s+/).filter(Boolean);
}

/** Edits allowed for a term that may match closely: 1 for 4 to 7 characters, 2 for 8 or more. */
function editBudget(term: string): number {
  return term.length >= 8 ? 2 : 1;
}

function closeEligible(term: string): boolean {
  return term.length >= MIN_CLOSE_TERM && !/\d/.test(term);
}

/**
 * True when the optimal string alignment distance (insert, delete, substitute, or swap two
 * adjacent characters) between a and b is at most max. Only cells within max of the diagonal
 * are computed, and the loop stops as soon as a whole row is over the limit.
 */
function withinEditDistance(a: string, b: string, max: number): boolean {
  const n = a.length;
  const m = b.length;
  if (Math.abs(n - m) > max) return false;
  if (a === b) return true;
  const over = max + 1;
  let before = new Array<number>(m + 1).fill(over);
  let prev = new Array<number>(m + 1);
  let cur = new Array<number>(m + 1);
  for (let j = 0; j <= m; j++) prev[j] = j <= max ? j : over;
  for (let i = 1; i <= n; i++) {
    cur.fill(over);
    cur[0] = i <= max ? i : over;
    let rowMin = cur[0];
    const lo = Math.max(1, i - max);
    const hi = Math.min(m, i + max);
    const ai = a.charCodeAt(i - 1);
    for (let j = lo; j <= hi; j++) {
      const bj = b.charCodeAt(j - 1);
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ai === bj ? 0 : 1));
      if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === bj) {
        v = Math.min(v, before[j - 2] + 1);
      }
      if (v > over) v = over;
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return false;
    const spare = before;
    before = prev;
    prev = cur;
    cur = spare;
  }
  return prev[m] <= max;
}

/**
 * True when the term is within its edit budget of the word, or of the start of the word
 * (the term's length, plus or minus one), so a typo in a word still being typed matches.
 * The first characters must be equal.
 */
function closeToWord(term: string, word: string, budget: number): boolean {
  if (term.charCodeAt(0) !== word.charCodeAt(0)) return false;
  if (withinEditDistance(term, word, budget)) return true;
  const len = term.length;
  for (let p = len - 1; p <= len + 1; p++) {
    if (p < word.length && withinEditDistance(term, word.slice(0, p), budget)) return true;
  }
  return false;
}

/** Query terms this short, with no digit, must match at the start of a word. */
const MAX_WORD_START_TERM = 3;

/**
 * The exact test for one query term. A term of 3 characters or fewer with no digit must start a word, so "gov"
 * finds "governance" and "rag" finds "rag" but not "storage". Longer terms, and terms with a digit, may match
 * anywhere, as before.
 */
function termMatchesExact(term: string, text: string): boolean {
  if (term.length > MAX_WORD_START_TERM || /\d/.test(term)) return text.includes(term);
  for (let at = text.indexOf(term); at !== -1; at = text.indexOf(term, at + 1)) {
    if (at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])) return true;
  }
  return false;
}

function termMatchesClose(term: string, index: SearchIndex): boolean {
  if (termMatchesExact(term, index.text)) return true;
  if (!closeEligible(term)) return false;
  const budget = editBudget(term);
  return index.words.some((word) => closeToWord(term, word, budget));
}

/**
 * Exact: every term is a substring of index.text, with hyphens loosened on both sides. A term of 3 characters or
 * fewer with no digit must start a word (see termMatchesExact).
 */
export function matchesExact(query: string, index: SearchIndex): boolean {
  return queryTerms(query).every((t) => termMatchesExact(t, index.text));
}

/** Close: every term matches exactly OR is within the edit-distance budget of a word (or of a word's prefix). */
export function matchesClose(query: string, index: SearchIndex): boolean {
  return queryTerms(query).every((t) => termMatchesClose(t, index));
}

/**
 * Groups of terms or phrases treated as related for search, such as an acronym and its expansion. Each phrase
 * is lower case, with hyphens written as spaces and single spaces between words. lib/search-synonyms.ts holds
 * the project's list.
 */
export type SynonymGroups = readonly (readonly string[])[];

/** One synonym phrase found in the query: its group, and the group's phrase that the reader typed (singular). */
interface RelatedSlot {
  group: number;
  typed: string;
}

/** A query read against synonym groups: the phrases found in it, and the terms left over. */
interface RelatedPlan {
  slots: RelatedSlot[];
  rest: string[];
}

/** Letters and digits only at both ends, so "rbac," still reads as the phrase "rbac". */
function trimTerm(term: string): string {
  return term.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

const LETTER_OR_DIGIT = "[\\p{L}\\p{N}]";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * A phrase on word boundaries, or its plural with a final "s". Its words may be split by any spaces, but not by
 * a line break between fields.
 */
function phrasePattern(phrase: string): string {
  return phrase.split(" ").map(escapeRegExp).join("[^\\S\\n]+");
}

interface CompiledGroups {
  /** Phrase to group number. */
  lookup: Map<string, number>;
  longest: number;
  /** One pattern per group, matching any of its phrases on word boundaries. */
  any: RegExp[];
  /** One pattern per phrase, by group, in group order. */
  each: RegExp[][];
}

const compiled = new WeakMap<SynonymGroups, CompiledGroups>();

function compileGroups(groups: SynonymGroups): CompiledGroups {
  const cached = compiled.get(groups);
  if (cached) return cached;
  const lookup = new Map<string, number>();
  let longest = 1;
  const wrap = (body: string) => new RegExp(`(?<!${LETTER_OR_DIGIT})(?:${body})s?(?!${LETTER_OR_DIGIT})`, "u");
  groups.forEach((group, g) => {
    for (const phrase of group) {
      if (!lookup.has(phrase)) lookup.set(phrase, g);
      longest = Math.max(longest, phrase.split(" ").length);
    }
  });
  const result: CompiledGroups = {
    lookup,
    longest,
    any: groups.map((group) => wrap(group.map(phrasePattern).join("|"))),
    each: groups.map((group) => group.map((phrase) => wrap(phrasePattern(phrase)))),
  };
  compiled.set(groups, result);
  return result;
}

/**
 * Finds synonym phrases in the query on word boundaries, longest first: the phrase with the most words wins,
 * then the longer one, then the earlier one. Phrases do not overlap. A phrase typed with a final "s" counts.
 * Null when the query holds none.
 */
function planRelated(terms: readonly string[], groups: SynonymGroups): RelatedPlan | null {
  const { lookup, longest } = compileGroups(groups);
  const words = terms.map(trimTerm);
  const found: { start: number; size: number; phrase: string; group: number }[] = [];
  for (let start = 0; start < words.length; start++) {
    for (let size = Math.min(longest, words.length - start); size >= 1; size--) {
      const slice = words.slice(start, start + size);
      if (slice.some((w) => w === "")) continue;
      const typed = slice.join(" ");
      const phrase = lookup.has(typed) ? typed : typed.endsWith("s") ? typed.slice(0, -1) : typed;
      const group = lookup.get(phrase);
      if (group !== undefined) found.push({ start, size, phrase, group });
    }
  }
  if (found.length === 0) return null;
  found.sort((a, b) => b.size - a.size || b.phrase.length - a.phrase.length || a.start - b.start);
  const taken = new Array<boolean>(terms.length).fill(false);
  const chosen: typeof found = [];
  for (const f of found) {
    if (taken.slice(f.start, f.start + f.size).some(Boolean)) continue;
    for (let i = f.start; i < f.start + f.size; i++) taken[i] = true;
    chosen.push(f);
  }
  chosen.sort((a, b) => a.start - b.start);
  return {
    slots: chosen.map((f) => ({ group: f.group, typed: f.phrase })),
    rest: terms.filter((_, i) => !taken[i]),
  };
}

function matchesPlan(plan: RelatedPlan, index: SearchIndex, groups: SynonymGroups): boolean {
  const { any } = compileGroups(groups);
  return plan.rest.every((t) => termMatchesExact(t, index.text)) && plan.slots.every((s) => any[s.group].test(index.text));
}

/**
 * Related: the query holds at least one synonym phrase (on word boundaries, longest first), the item holds
 * a phrase of that phrase's group on word boundaries, and every other term matches exactly.
 * False when the query holds no synonym phrase.
 */
export function matchesRelated(query: string, index: SearchIndex, groups: SynonymGroups): boolean {
  const plan = planRelated(queryTerms(query), groups);
  return plan !== null && matchesPlan(plan, index, groups);
}

export type SearchMode = "all" | "exact" | "related" | "close";

export interface SearchResult<T> {
  items: T[];
  mode: SearchMode;
  /**
   * Mode "related" only: the group phrases that matched at least one returned item, by synonym phrase in query
   * order and then in group order, without the phrases the reader typed.
   */
  related?: string[];
}

/**
 * "all" for a blank query (returns every item). Otherwise the exact matches with mode "exact"; only if there
 * are none and options.synonyms is given, the related matches with mode "related"; only if there are none,
 * the close matches with mode "close" (possibly empty). Close matching never uses synonyms. Input order is kept.
 */
export function searchItems<T>(
  items: readonly T[],
  query: string,
  indexOf: (item: T) => SearchIndex,
  options?: { synonyms?: SynonymGroups },
): SearchResult<T> {
  const terms = queryTerms(query);
  if (terms.length === 0) return { items: [...items], mode: "all" };
  const exact = items.filter((item) => {
    const { text } = indexOf(item);
    return terms.every((t) => termMatchesExact(t, text));
  });
  if (exact.length > 0) return { items: exact, mode: "exact" };
  const groups = options?.synonyms;
  const plan = groups ? planRelated(terms, groups) : null;
  if (groups && plan) {
    const related = items.filter((item) => matchesPlan(plan, indexOf(item), groups));
    if (related.length > 0) return { items: related, mode: "related", related: relatedPhrases(plan, related, indexOf, groups) };
  }
  const close = items.filter((item) => {
    const index = indexOf(item);
    return terms.every((t) => termMatchesClose(t, index));
  });
  return { items: close, mode: "close" };
}

/**
 * The related phrases, in SearchResult.related order, that at least one of the given items holds. A list that
 * filters search results further (by lifecycle stage, say) passes the rows it still shows, so its note never names
 * a term that only hidden rows hold. Empty when the query holds no synonym phrase.
 */
export function relatedTermsIn<T>(
  query: string,
  items: readonly T[],
  indexOf: (item: T) => SearchIndex,
  groups: SynonymGroups,
): string[] {
  const plan = planRelated(queryTerms(query), groups);
  return plan ? relatedPhrases(plan, items, indexOf, groups) : [];
}

function relatedPhrases<T>(
  plan: RelatedPlan,
  items: readonly T[],
  indexOf: (item: T) => SearchIndex,
  groups: SynonymGroups,
): string[] {
  const { each } = compileGroups(groups);
  const typed = new Set(plan.slots.map((s) => s.typed));
  const out: string[] = [];
  for (const slot of plan.slots) {
    groups[slot.group].forEach((phrase, i) => {
      if (typed.has(phrase) || out.includes(phrase)) return;
      if (items.some((item) => each[slot.group][i].test(indexOf(item).text))) out.push(phrase);
    });
  }
  return out;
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
