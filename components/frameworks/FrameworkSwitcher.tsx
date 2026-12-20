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
    <div className="flex items-center gap-2" data-testid="framework-switcher">
      <label htmlFor={id} className="text-sm font-medium text-muted">
        Switch framework
      </label>
      <select
        id={id}
        value={current}
        onChange={(e) => router.push(`/frameworks/${e.target.value}/`)}
        className="min-h-10 rounded-md border border-line-strong bg-page px-2.5 py-1.5 text-sm font-medium text-ink pointer-coarse:min-h-11"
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
