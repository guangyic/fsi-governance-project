"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { withQuery, type QueryState } from "@/components/query";
import { PageBody, PageHeader, SearchBox, SearchMatchNote } from "@/components/ui";
import { plural } from "@/lib/crosswalk";
import { SEARCH_PARAM } from "@/lib/site";
import {
  buildSitePool,
  createSiteSearch,
  type SitePoolSource,
  type SiteSearchEntry,
  type SiteSearchGroup,
  type SiteSearchKind,
} from "@/lib/site-search";

/** Each group shows this many results until the reader asks for the rest. */
const GROUP_LIMIT = 20;

function Result({ e }: { e: SiteSearchEntry }) {
  return (
    <li>
      <Link
        href={e.href}
        data-testid="search-result"
        className="group block rounded-md px-2 py-2 hover:bg-surface sm:px-3"
      >
        <span className="block leading-snug">
          {e.framework ? <span className="mr-2 text-sm font-medium text-muted">{e.framework}</span> : null}
          {e.code ? <span className="mr-1.5 font-mono text-sm text-muted">{e.code}</span> : null}
          <span className="font-medium text-ink group-hover:underline group-focus-visible:underline">{e.title}</span>
        </span>
        <span className="mt-0.5 block truncate text-sm text-muted">{e.summary}</span>
      </Link>
    </li>
  );
}

function Group({
  group,
  query,
  showAll,
  onShowAll,
}: {
  group: SiteSearchGroup;
  query: string;
  showAll: boolean;
  onShowAll: () => void;
}) {
  const headingId = `search-group-${group.kind}`;
  const shown = showAll ? group.items : group.items.slice(0, GROUP_LIMIT);
  const hidden = group.items.length - shown.length;
  return (
    <section aria-labelledby={headingId} data-testid="search-group" data-kind={group.kind}>
      <h2 id={headingId} className="border-b border-line-strong pb-1 text-lg font-semibold tracking-tight sm:px-3">
        {group.label} <span className="font-normal text-muted tabular-nums">{group.items.length}</span>
      </h2>
      {group.related ? (
        <p className="mt-1.5 px-2 text-sm text-muted sm:px-3">
          <SearchMatchNote query={query} mode="related" related={group.related} />
        </p>
      ) : null}
      <ul className="mt-1 divide-y divide-line">
        {shown.map((e) => (
          <Result key={e.key} e={e} />
        ))}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={onShowAll}
          data-testid="search-show-all"
          className="mt-2 inline-flex min-h-10 items-center rounded-md border border-line-strong bg-page px-3 py-1.5 text-sm font-medium text-ink hover:bg-raised pointer-coarse:min-h-11 sm:ml-3"
        >
          Show all {group.items.length}
        </button>
      ) : null}
    </section>
  );
}

interface Expanded {
  query: string;
  kinds: SiteSearchKind[];
}
const NONE_EXPANDED: Expanded = { query: "", kinds: [] };

function SearchView({ source, query }: { source: SitePoolSource; query: QueryState }) {
  const fromAddress = query.get(SEARCH_PARAM);
  const [text, setText] = useState(fromAddress);
  // Values this view wrote to the address. Any other value came from outside, such as the back button.
  const written = useRef(new Set<string>([fromAddress]));
  useEffect(() => {
    if (written.current.has(fromAddress)) return;
    written.current = new Set([fromAddress]);
    setText(fromAddress);
    setExpanded(NONE_EXPANDED);
  }, [fromAddress]);

  const onChange = (value: string) => {
    if (value.trim() !== text.trim()) setExpanded(NONE_EXPANDED);
    setText(value);
    written.current.add(value);
    query.set({ [SEARCH_PARAM]: value || null });
  };

  // The full placeholder does not fit a phone's box, so phones get a short one; the status line names the scope.
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639.98px)");
    const sync = () => setNarrow(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  // The pool and its indexes are built once; each keystroke only runs the search.
  const search = useMemo(() => createSiteSearch(buildSitePool(source)), [source]);
  const result = useMemo(() => search(text), [search, text]);
  const trimmed = text.trim();

  // "Show all" belongs to one query: a new query starts with every group cut to GROUP_LIMIT.
  const [expanded, setExpanded] = useState<Expanded>(NONE_EXPANDED);
  const expandedKinds = expanded.query === trimmed ? expanded.kinds : [];
  const results = useRef<HTMLDivElement>(null);
  const focusFirstRevealed = useRef<SiteSearchKind | null>(null);
  useEffect(() => {
    const kind = focusFirstRevealed.current;
    if (!kind) return;
    focusFirstRevealed.current = null;
    // The button is gone, so focus moves to the first result it revealed.
    results.current
      ?.querySelectorAll<HTMLElement>(`[data-kind="${kind}"] [data-testid="search-result"]`)
      [GROUP_LIMIT]?.focus();
  }, [expanded]);

  return (
    <>
      <PageHeader title="Search" compact>
        <SearchBox
          label="Search the crosswalk"
          value={text}
          onChange={onChange}
          placeholder={narrow ? "Search the crosswalk" : "Search controls, requirements, frameworks, and risks"}
          hint="When nothing matches exactly, finds related terms, then close spellings."
          wide
          autoFocus={query.ready && fromAddress === ""}
        />
      </PageHeader>
      <PageBody className="pt-5! sm:pt-6!">
        <p role="status" aria-live="polite" className="text-sm text-muted" data-testid="search-count">
          {trimmed === "" ? (
            "Type a word, an ID, or a reference to search controls, requirements, frameworks, and risks."
          ) : result.total === 0 ? (
            <>
              Nothing matches &ldquo;{trimmed}&rdquo;. Try a shorter or different word.
            </>
          ) : (
            <>
              {plural(result.total, "result")} for &ldquo;{trimmed}&rdquo;.
              <SearchMatchNote query={text} mode={result.mode} related={result.related} />
            </>
          )}
        </p>
        {result.groups.length > 0 ? (
          <div ref={results} className="mt-5 max-w-4xl space-y-8">
            {result.groups.map((g) => (
              <Group
                key={g.kind}
                group={g}
                query={text}
                showAll={expandedKinds.includes(g.kind)}
                onShowAll={() => {
                  focusFirstRevealed.current = g.kind;
                  setExpanded({ query: trimmed, kinds: [...expandedKinds, g.kind] });
                }}
              />
            ))}
          </div>
        ) : null}
      </PageBody>
    </>
  );
}

export default withQuery(SearchView);
