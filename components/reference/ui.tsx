// Building blocks shared by the reading pages: /guide/, /about/, /methodology/, and /downloads/.
// Collapsed sections use the shared Disclosure primitive from components/ui.tsx.
import type { ReactNode } from "react";
import { JumpNav } from "@/components/ui";
import { CopyButton } from "./CopyButton";

/**
 * The "On this page" rail. It is the shared JumpNav: a row of chips that scrolls sideways below lg, so
 * that a long list does not push the content below the fold on a phone, and a sticky side rail from lg up.
 */
export function OnThisPage({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <div className="min-w-0 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
      <JumpNav
        label="On this page"
        heading="On this page"
        items={items.map(([id, label]) => ({ key: id, href: `#${id}`, label }))}
      />
    </div>
  );
}

/** The two-column grid of a reading page: the rail on the left, the content on the right. */
export const referenceGridClass = "grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12";

/** A visible page section with an h2. */
export function Section({
  id,
  title,
  children,
  testId,
}: {
  id: string;
  title: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <section aria-labelledby={id} className="mt-12 first:mt-0" data-testid={testId}>
      <h2 id={id} className="scroll-mt-24 text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="prose-block mt-3">{children}</div>
    </section>
  );
}

/** A heading inside a section or a Disclosure. `level` keeps the page outline in order. */
export function SubHeading({ id, level = 3, children }: { id?: string; level?: 3 | 4; children: ReactNode }) {
  const H = `h${level}` as const;
  return (
    <H id={id} className={`scroll-mt-24 pt-2 font-semibold ${level === 3 ? "text-lg" : "text-base"}`}>
      {children}
    </H>
  );
}

/**
 * A table with a caption, column headers, and row headers. It scrolls sideways inside its own frame
 * when it is wider than the screen, so the page itself never does.
 */
export function DefTable({
  caption,
  head,
  rows,
  minWidth = "32rem",
  numeric = [],
  testId,
}: {
  caption: string;
  head: string[];
  rows: { key: string; cells: ReactNode[] }[];
  minWidth?: string;
  /** Indexes of columns that hold numbers, which are right aligned. */
  numeric?: number[];
  testId?: string;
}) {
  const align = (i: number) => (numeric.includes(i) ? "text-right tabular-nums" : "");
  return (
    <div
      className="overflow-x-auto rounded-lg border border-line"
      tabIndex={0}
      role="region"
      aria-label={caption}
      data-testid={testId}
    >
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-surface">
          <tr>
            {head.map((h, i) => (
              <th key={h || i} scope="col" className={`px-3 py-2 font-semibold ${align(i)}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.key}>
              {r.cells.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className={`px-3 py-2.5 align-top font-normal ${align(i)}`}>
                    {cell}
                  </th>
                ) : (
                  <td key={i} className={`px-3 py-2.5 align-top ${align(i)}`}>
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A block of code or commands that scrolls sideways inside its own frame, with a copy button. */
export function CodeBlock({ label, code, testId }: { label: string; code: string; testId?: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 flex min-h-9 items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        <CopyButton text={code} label={label} />
      </div>
      <pre
        tabIndex={0}
        role="region"
        aria-label={label}
        className="overflow-x-auto rounded-lg border border-line bg-surface p-4 font-mono text-sm leading-relaxed"
        data-testid={testId}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

/** The plain-language summary at the top of a reference page. */
export function InShort({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4 sm:p-5" data-testid="in-short">
      <ul className="list-disc space-y-1.5 pl-5">{children}</ul>
    </div>
  );
}

/** Inline code or an identifier. */
export function Code({ children }: { children: ReactNode }) {
  return <code className="whitespace-nowrap rounded bg-raised px-1 py-0.5 font-mono text-[0.85em]">{children}</code>;
}
