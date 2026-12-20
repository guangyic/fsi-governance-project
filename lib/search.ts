import {
  loosenText,
  matchesClose,
  matchesExact,
  matchesRelated,
  normaliseText,
  relatedTermsIn,
  searchItems,
  type SearchIndex,
  type SearchMode,
  type SearchResult,
} from "./crosswalk";
import { SYNONYM_GROUPS } from "./search-synonyms";

/** searchItems with the project's synonym list: exact matches, then related terms, then close spellings. */
export function searchWithSynonyms<T>(items: readonly T[], query: string, indexOf: (item: T) => SearchIndex): SearchResult<T> {
  return searchItems(items, query, indexOf, { synonyms: SYNONYM_GROUPS });
}

/**
 * True when the index matches the query the way searchWithSynonyms matched it in this mode. A list uses it to
 * tell whether a matched row's visible text also matches, or only its hidden detail does.
 */
export function matchesInMode(mode: SearchMode, query: string, index: SearchIndex): boolean {
  if (mode === "exact") return matchesExact(query, index);
  if (mode === "related") return matchesRelated(query, index, SYNONYM_GROUPS);
  if (mode === "close") return matchesClose(query, index);
  return true;
}

/** The related phrases from the project's synonym list that at least one of the items holds (see relatedTermsIn). */
export function relatedTermsWithSynonyms<T>(query: string, items: readonly T[], indexOf: (item: T) => SearchIndex): string[] {
  return relatedTermsIn(query, items, indexOf, SYNONYM_GROUPS);
}

/** “a”; “a” and “b”; “a”, “b”, and “c”: each term in curly quotes, joined with the Oxford comma. */
export function quoteList(terms: readonly string[]): string {
  const quoted = terms.map((t) => `\u201c${t}\u201d`);
  if (quoted.length <= 2) return quoted.join(" and ");
  return `${quoted.slice(0, -1).join(", ")}, and ${quoted[quoted.length - 1]}`;
}

/**
 * searchItems loosens a hyphenated query term into words that may match anywhere, so "CC-GOV-01" also finds
 * a control whose text holds "cc", "gov", and "01" apart. Among exact matches, this keeps the items that hold
 * each hyphenated term as one phrase ("cc gov 01"), when any do. Otherwise it returns the items unchanged.
 */
export function preferHyphenatedPhrases<T>(items: T[], query: string, indexOf: (item: T) => SearchIndex): T[] {
  const phrases = query
    .split(/\s+/)
    .filter((term) => /[-\u2010-\u2013]/.test(term))
    .map((term) => loosenText(normaliseText(term)).trim())
    .filter((phrase) => phrase.includes(" "));
  if (phrases.length === 0) return items;
  const kept = items.filter((item) => {
    const { text } = indexOf(item);
    return phrases.every((phrase) => text.includes(phrase));
  });
  return kept.length > 0 ? kept : items;
}
