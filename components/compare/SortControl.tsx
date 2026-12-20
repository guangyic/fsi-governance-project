"use client";

import { useId } from "react";
import { CONTROL_SORTS, type ControlSort } from "@/lib/crosswalk";

/**
 * The three sort orders as one row of pressed-state buttons, so each order is one click away.
 * The state lives in the `sort` query parameter (the caller passes `onChange`).
 */
export function SortControl({ value, onChange }: { value: ControlSort; onChange: (sort: ControlSort) => void }) {
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-wrap items-center gap-2" data-testid="sort-control">
      <span id={labelId} className="text-sm font-medium">
        Sort
      </span>
      <div className="flex flex-wrap gap-1 sm:flex-nowrap sm:gap-0">
        {CONTROL_SORTS.map((s) => (
          <button
            key={s.value}
            type="button"
            aria-pressed={value === s.value}
            data-sort={s.value}
            onClick={() => onChange(s.value)}
            className={`min-h-10 rounded-md border border-line-strong px-3 text-sm font-medium whitespace-nowrap pointer-coarse:min-h-11 sm:rounded-none sm:first:rounded-l-md sm:last:rounded-r-md sm:[&:not(:first-child)]:-ml-px ${
              value === s.value ? "relative z-10 border-accent bg-accent text-accent-ink" : "bg-page text-ink hover:bg-raised"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The next order when the reader selects the sortable "Frameworks" column header. */
export function nextSort(sort: ControlSort): ControlSort {
  return sort === "library" ? "most-agreed" : sort === "most-agreed" ? "least-covered" : "library";
}
