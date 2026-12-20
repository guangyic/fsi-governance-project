"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";

/**
 * "Switch framework": one select that opens another framework's page. It replaces a row of 14 links.
 * Choosing an option navigates at once; the current framework is the selected option.
 */
export function FrameworkSwitcher({ current, frameworks }: { current: string; frameworks: { id: string; short_name: string }[] }) {
  const router = useRouter();
  const id = useId();
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none" data-testid="framework-switcher">
      <label htmlFor={id} className="shrink-0 text-sm font-medium text-muted max-sm:sr-only">
        Switch framework
      </label>
      <select
        id={id}
        value={current}
        onChange={(e) => router.push(`/frameworks/${e.target.value}/`)}
        className="min-h-10 w-full min-w-0 rounded-md border sm:w-auto border-line-strong bg-page px-2.5 py-1.5 text-sm font-medium text-ink pointer-coarse:min-h-11"
      >
        {frameworks.map((f) => (
          <option key={f.id} value={f.id}>
            {f.short_name}
          </option>
        ))}
      </select>
    </div>
  );
}
