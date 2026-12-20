"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { GapControlSummaryItem } from "@/lib/crosswalk";

/** How many chips a list shows before "Show all n". */
export const CHIP_LIMIT = 10;

/**
 * One control-level list of the gap analysis: a heading with its count, then the controls as linked
 * chips (ID and title). Lists longer than CHIP_LIMIT show the first CHIP_LIMIT and a "Show all n" button.
 */
export function ControlChipList({
  heading,
  items,
  titles,
  kind,
}: {
  heading: string;
  items: GapControlSummaryItem[];
  titles: ReadonlyMap<string, string>;
  kind: "not-covered" | "covered-in-part";
}) {
  const headingId = useId();
  const listId = useId();
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? items : items.slice(0, CHIP_LIMIT);
  return (
    <div data-testid={`gap-controls-${kind}`} data-count={items.length}>
      <h3 id={headingId} className="text-base font-semibold">
        {heading} <span className="font-normal tabular-nums text-muted">({items.length})</span>
      </h3>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-muted">None.</p>
      ) : (
        <>
          <ul id={listId} aria-labelledby={headingId} className="mt-2 flex flex-wrap gap-1.5">
            {shown.map((item) => (
              <li key={item.control_id}>
                <Link
                  href={`/controls/${item.control_id}/`}
                  data-testid="gap-control-chip"
                  data-control-id={item.control_id}
                  className={`inline-flex min-h-8 items-baseline gap-1.5 rounded-md border px-2 py-1 text-sm hover:underline pointer-coarse:min-h-11 pointer-coarse:items-center ${
                    kind === "not-covered" ? "border-[var(--tone-bad-fg)] bg-page" : "border-line-strong bg-page"
                  }`}
                >
                  <span className="font-mono text-xs">{item.control_id}</span>
                  <span>{titles.get(item.control_id) ?? item.control_id}</span>
                </Link>
              </li>
            ))}
          </ul>
          {items.length > CHIP_LIMIT ? (
            <button
              type="button"
              aria-expanded={showAll}
              aria-controls={listId}
              onClick={() => setShowAll((v) => !v)}
              data-testid="gap-controls-show-all"
              className="mt-2 inline-flex min-h-10 items-center rounded-md border border-line-strong bg-page px-3 text-sm font-medium hover:bg-raised pointer-coarse:min-h-11"
            >
              {showAll ? "Show fewer" : `Show all ${items.length}`}
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}
