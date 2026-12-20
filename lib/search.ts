import { loosenText, normaliseText, type SearchIndex } from "./crosswalk";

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
