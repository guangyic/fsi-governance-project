// Site-wide search (/search/): one pool of controls, requirements, frameworks, and risks, searched in one pass
// with the project's search tiers, then grouped by kind.
import { anchorId, buildSearchIndex, type SearchIndex, type SearchMode } from "./crosswalk";
import { matchesInMode, preferHyphenatedPhrases, searchWithSynonyms } from "./search";
import type { Control, Crosswalk, Framework, Requirement, Risk } from "./types";

export type SiteSearchKind = "controls" | "requirements" | "frameworks" | "risks";

/** The groups of the results page, in order, with their headings. */
export const SITE_SEARCH_GROUPS: readonly { kind: SiteSearchKind; label: string }[] = [
  { kind: "controls", label: "Controls" },
  { kind: "requirements", label: "Requirements" },
  { kind: "frameworks", label: "Frameworks" },
  { kind: "risks", label: "Risks" },
];

/** One searchable item, with what its result row shows and where it links. */
export interface SiteSearchEntry {
  kind: SiteSearchKind;
  /** Unique across the pool. */
  key: string;
  /** The id or ref, shown in the mono style. Frameworks have none. */
  code?: string;
  title: string;
  /** The muted line under the title. */
  summary: string;
  /** Requirements only: the framework's short name. */
  framework?: string;
  /** Searched, but not shown: a requirement's section, a framework's publisher and jurisdiction. */
  extra?: string[];
  href: string;
}

/** The slim arrays the search page ships: only the fields that are searched or shown. */
export interface SitePoolSource {
  controls: Pick<Control, "id" | "title" | "summary">[];
  requirements: Pick<Requirement, "id" | "framework_id" | "ref" | "title" | "summary" | "section">[];
  frameworks: Pick<Framework, "id" | "short_name" | "name" | "publisher" | "jurisdiction">[];
  risks: Pick<Risk, "id" | "title" | "summary">[];
}

/** Picks the slim arrays from the dataset, on the server. */
export function sitePoolSource(cw: Pick<Crosswalk, "controls" | "requirements" | "frameworks" | "risk_taxonomies">): SitePoolSource {
  return {
    controls: cw.controls.map(({ id, title, summary }) => ({ id, title, summary })),
    requirements: cw.requirements.map(({ id, framework_id, ref, title, summary, section }) => ({ id, framework_id, ref, title, summary, section })),
    frameworks: cw.frameworks.map(({ id, short_name, name, publisher, jurisdiction }) => ({ id, short_name, name, publisher, jurisdiction })),
    risks: cw.risk_taxonomies.flatMap((t) => t.risks.map(({ id, title, summary }) => ({ id, title, summary }))),
  };
}

/** The pool in group order, each kind in data order. Mapping rationales and notes are not searched here. */
export function buildSitePool(src: SitePoolSource): SiteSearchEntry[] {
  const shortName = new Map(src.frameworks.map((f) => [f.id, f.short_name]));
  return [
    ...src.controls.map(
      (c): SiteSearchEntry => ({
        kind: "controls",
        key: `control:${c.id}`,
        code: c.id,
        title: c.title,
        summary: c.summary,
        href: `/controls/${c.id}/`,
      }),
    ),
    ...src.requirements.map(
      (r): SiteSearchEntry => ({
        kind: "requirements",
        key: `requirement:${r.id}`,
        code: r.ref,
        title: r.title,
        summary: r.summary,
        framework: shortName.get(r.framework_id) ?? r.framework_id,
        extra: r.section ? [r.section] : undefined,
        href: `/frameworks/${r.framework_id}/#${anchorId("req", r.id)}`,
      }),
    ),
    ...src.frameworks.map(
      (f): SiteSearchEntry => ({
        kind: "frameworks",
        key: `framework:${f.id}`,
        title: f.short_name,
        summary: f.name,
        extra: [f.publisher, f.jurisdiction].filter(Boolean),
        href: `/frameworks/${f.id}/`,
      }),
    ),
    ...src.risks.map(
      (r): SiteSearchEntry => ({
        kind: "risks",
        key: `risk:${r.id}`,
        code: r.id,
        title: r.title,
        summary: r.summary,
        href: `/risks/#${anchorId("risk", r.id)}`,
      }),
    ),
  ];
}

/** The fields a result's name is made of: its id or ref and its title. */
export function primaryFields(e: SiteSearchEntry): (string | undefined)[] {
  return [e.code, e.title];
}

/** Everything that is searched. */
export function searchFields(e: SiteSearchEntry): (string | undefined)[] {
  return [e.code, e.title, e.summary, ...(e.extra ?? [])];
}

/**
 * Stable partition: the items whose name (primaryIndexOf) matches the query in this mode first, then the items
 * that match only elsewhere, such as in the summary. Order within each part is kept.
 */
export function primaryMatchesFirst<T>(items: readonly T[], query: string, mode: SearchMode, primaryIndexOf: (item: T) => SearchIndex): T[] {
  if (mode === "all") return [...items];
  const first: T[] = [];
  const rest: T[] = [];
  for (const item of items) (matchesInMode(mode, query, primaryIndexOf(item)) ? first : rest).push(item);
  return [...first, ...rest];
}

export interface SiteSearchGroup {
  kind: SiteSearchKind;
  label: string;
  items: SiteSearchEntry[];
}

export interface SiteSearchResult {
  mode: SearchMode;
  related?: string[];
  total: number;
  /** Non-empty groups only, in SITE_SEARCH_GROUPS order. */
  groups: SiteSearchGroup[];
}

/**
 * Builds the indexes of a pool once and returns the search function. A blank query returns no results (the page
 * shows a prompt instead of everything). The whole pool is searched in one pass, so the page has one mode.
 */
export function createSiteSearch(pool: readonly SiteSearchEntry[]): (query: string) => SiteSearchResult {
  const all = new Map(pool.map((e) => [e, buildSearchIndex(searchFields(e))]));
  const primary = new Map(pool.map((e) => [e, buildSearchIndex(primaryFields(e))]));
  const indexOf = (e: SiteSearchEntry) => all.get(e)!;
  const primaryIndexOf = (e: SiteSearchEntry) => primary.get(e)!;
  return (query) => {
    const found = searchWithSynonyms(pool, query, indexOf);
    if (found.mode === "all") return { mode: "all", total: 0, groups: [] };
    // An id such as CC-GOV-01 finds that control, not every item that holds "gov" and "01" apart.
    const items = found.mode === "exact" ? preferHyphenatedPhrases(found.items, query, indexOf) : found.items;
    const groups = SITE_SEARCH_GROUPS.map(({ kind, label }) => ({
      kind,
      label,
      items: primaryMatchesFirst(
        items.filter((e) => e.kind === kind),
        query,
        found.mode,
        primaryIndexOf,
      ),
    })).filter((g) => g.items.length > 0);
    return { mode: found.mode, related: found.related, total: items.length, groups };
  };
}
