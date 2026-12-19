// Building blocks shared by the two reference pages, /methodology/ and /downloads/.
import type { ReactNode } from "react";
import { disclosureClass } from "@/components/ui";

/** The sticky "On this page" rail. Below lg it is a box of links above the content. */
export function OnThisPage({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <nav
      aria-label="On this page"
      className="rounded-lg border border-line bg-surface p-4 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
    >
      <h2 className="text-sm font-semibold lg:text-xs lg:uppercase lg:tracking-wide lg:text-muted">On this page</h2>
      <ol className="mt-2 grid grid-cols-1 gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2 lg:grid-cols-1 lg:gap-0 lg:border-l lg:border-line">
        {items.map(([id, label]) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="link inline-block py-1 lg:-ml-px lg:block lg:border-l-2 lg:border-transparent lg:py-1.5 lg:pl-3 lg:text-muted lg:no-underline lg:hover:border-line-strong lg:hover:text-ink lg:hover:underline"
            >
              {label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The two-column grid of a reference page: the rail on the left, the content on the right. */
export const referenceGridClass = "grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12";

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
      <h2 id={id} className="scroll-mt-4 text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="prose-block mt-3">{children}</div>
    </section>
  );
}

export function SubHeading({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3 id={id} className="pt-2 text-lg font-semibold">
      {children}
    </h3>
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
              <th key={h} scope="col" className={`px-3 py-2 font-semibold ${align(i)}`}>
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

/** A block of code or commands that scrolls sideways inside its own frame on a narrow screen. */
export function CodeBlock({ label, code, testId }: { label: string; code: string; testId?: string }) {
  return (
    <pre
      tabIndex={0}
      role="region"
      aria-label={label}
      className="overflow-x-auto rounded-lg border border-line bg-surface p-4 font-mono text-sm leading-relaxed"
      data-testid={testId}
    >
      <code>{code}</code>
    </pre>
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

/** A collapsed block of detail with a link-styled summary line. */
export function More({ summary, children, testId }: { summary: ReactNode; children: ReactNode; testId?: string }) {
  return (
    <details className="group rounded-lg border border-line px-4 py-2.5" data-testid={testId}>
      <summary className={disclosureClass}>{summary}</summary>
      <div className="prose-block mt-3 pb-1.5">{children}</div>
    </details>
  );
}

/** Inline code or an identifier. */
export function Code({ children }: { children: ReactNode }) {
  return <code className="whitespace-nowrap rounded bg-raised px-1 py-0.5 font-mono text-[0.85em]">{children}</code>;
}
