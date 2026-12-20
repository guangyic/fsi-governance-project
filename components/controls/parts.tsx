// Small display pieces shared by the control library, the control pages, and the AI risks page.
// Server-safe: no hooks, so both server and client components can use them.
import type { ReactNode } from "react";

/**
 * "Covered by N of M frameworks", with a thin bar for scanning a long list. The bar is decorative;
 * the text carries the meaning. On a phone the words around the numbers stay for screen readers only.
 */
export function AgreementCount({ covering, total }: { covering: number; total: number }) {
  const pct = total > 0 ? Math.round((covering / total) * 100) : 0;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm tabular-nums" data-testid="control-agreement">
      <span aria-hidden="true" className="relative hidden h-1.5 w-16 overflow-hidden rounded-full bg-raised sm:block">
        <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </span>
      <span>
        <span className="max-sm:sr-only">Covered by </span>
        <span className="font-semibold">{covering}</span> of {total}
        <span className="max-sm:sr-only"> frameworks</span>
      </span>
    </span>
  );
}

/**
 * Text cut to `words` words with an ellipsis while its ExpandableRow is closed. Opening the row
 * shows the rest in place, so the full text is never repeated.
 */
export function ClampWords({ text, words = 25 }: { text: string; words?: number }) {
  const parts = text.trim().split(/\s+/);
  if (parts.length <= words) return <>{text}</>;
  const head = parts.slice(0, words).join(" ").replace(/[,;:]$/, "");
  const tail = parts.slice(words).join(" ");
  return (
    <>
      {head}
      <span className="group-open/row:hidden">&hellip;</span>
      <span className="hidden group-open/row:inline">
        {/[,;:]$/.test(parts[words - 1]) ? parts[words - 1].slice(-1) : ""} {tail}
      </span>
    </>
  );
}

/** A plain-text chip for a summary line: no link, so the whole row stays one toggle. */
export function PlainChip({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className="inline-flex items-center rounded border border-line-strong px-1.5 font-mono text-xs leading-5 text-ink"
    >
      {children}
    </span>
  );
}

/** A linked chip for expanded detail and short lists: the id in code font and the title. */
export const linkChipClass =
  "inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line-strong bg-page px-2.5 py-1 text-sm hover:bg-surface pointer-coarse:min-h-11";
