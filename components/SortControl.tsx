"use client";

import { useId } from "react";
import { CONTROL_SORTS, type ControlSort } from "@/lib/crosswalk";

/**
 * SortControl: the one sort control of the control lists (the matrix and the control library). A labelled
 * select with the three orders: "Library order" (the default), "Most agreed first", and "Least covered
 * first". The state lives in the `sort` query parameter: the caller passes `onChange`, which removes the
 * parameter for the default order.
 */
export function SortControl({ value, onChange }: { value: ControlSort; onChange: (sort: ControlSort) => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        Sort
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as ControlSort)}
        data-testid="sort-control"
        className="min-h-10 rounded-md border border-line-strong bg-page px-2.5 py-1.5 text-sm text-ink pointer-coarse:min-h-11"
      >
        {CONTROL_SORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** The next order when the reader selects the sortable "Frameworks" column header of the matrix. */
export function nextSort(sort: ControlSort): ControlSort {
  return sort === "library" ? "most-agreed" : sort === "most-agreed" ? "least-covered" : "library";
}
