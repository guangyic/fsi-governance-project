import type { ReactNode } from "react";
import Link from "next/link";

/** The one content width used by the header, every page, and the footer. */
export const containerClass = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

/** The grid mark used in the header and the footer. */
export function Logo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`${className} shrink-0 text-accent`} fill="currentColor">
      <rect x="2" y="2" width="6" height="6" rx="1" />
      <rect x="9" y="2" width="6" height="6" rx="1" opacity="0.55" />
      <rect x="16" y="2" width="6" height="6" rx="1" />
      <rect x="2" y="9" width="6" height="6" rx="1" opacity="0.55" />
      <rect x="9" y="9" width="6" height="6" rx="1" />
      <rect x="16" y="9" width="6" height="6" rx="1" opacity="0.3" />
      <rect x="2" y="16" width="6" height="6" rx="1" />
      <rect x="9" y="16" width="6" height="6" rx="1" opacity="0.3" />
      <rect x="16" y="16" width="6" height="6" rx="1" opacity="0.55" />
    </svg>
  );
}

/**
 * The masthead of every page: a full-width band with the breadcrumb, an eyebrow, the h1, a short
 * introduction, and optional key facts underneath.
 */
export function PageHeader({
  title,
  intro,
  eyebrow,
  breadcrumb,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  eyebrow?: ReactNode;
  breadcrumb?: { href?: string; label: string }[];
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-line bg-surface">
      <header className={`${containerClass} pb-8 pt-6 sm:pb-10 sm:pt-8`}>
        {breadcrumb ? <Breadcrumb items={breadcrumb} /> : <div className="h-2 sm:h-3" aria-hidden="true" />}
        {eyebrow ? <p className="mb-2 text-sm font-medium text-muted">{eyebrow}</p> : null}
        <h1 className="max-w-4xl text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {intro ? <div className="mt-3 max-w-3xl text-base text-muted sm:text-lg">{intro}</div> : null}
        {children ? <div className="mt-5">{children}</div> : null}
      </header>
    </div>
  );
}

/** The body of a page, below the masthead. */
export function PageBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${containerClass} py-8 sm:py-10 ${className}`}>{children}</div>;
}

/** A row of key facts for a masthead: a number or short value, and its label. */
export function FactList({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-3">
      {facts.map((f) => (
        <div key={f.label} className="flex flex-col-reverse">
          <dt className="text-sm text-muted">{f.label}</dt>
          <dd className="text-xl font-semibold tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Breadcrumb({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden="true">/</span> : null}
            {item.href ? (
              <Link href={item.href} className="link inline-block py-0.5">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * In-page navigation for long pages. Below the lg breakpoint it is a row of chips that scrolls
 * sideways; from lg up it is a vertical list meant for a sticky side rail.
 */
export function JumpNav({
  label,
  heading,
  items,
}: {
  label: string;
  heading?: string;
  items: { href: string; label: ReactNode; count?: number; key: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={label}>
      {heading ? (
        <p className="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-muted lg:block" aria-hidden="true">
          {heading}
        </p>
      ) : null}
      <ul className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-l lg:border-line lg:px-0 lg:pb-0">
        {items.map((item) => (
          <li key={item.key} className="shrink-0">
            <a
              href={item.href}
              className="flex min-h-9 items-center justify-between gap-3 whitespace-nowrap rounded-md border border-line-strong bg-page px-2.5 py-1 text-sm font-medium hover:bg-surface lg:-ml-px lg:min-h-0 lg:whitespace-normal lg:rounded-none lg:border-0 lg:border-l-2 lg:border-transparent lg:bg-transparent lg:py-1.5 lg:pl-3 lg:pr-1 lg:font-normal lg:text-muted lg:hover:border-line-strong lg:hover:bg-transparent lg:hover:text-ink"
            >
              <span>{item.label}</span>
              {item.count !== undefined ? <span className="tabular-nums text-muted">{item.count}</span> : null}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A right-pointing arrow for calls to action. Decorative: the link text carries the meaning. */
export function ArrowIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

/** The heading block that opens a section of a long page: an optional eyebrow, the h2, and a lede. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="max-w-3xl">
      {eyebrow ? <p className="mb-1.5 text-sm font-semibold text-accent">{eyebrow}</p> : null}
      <h2 id={id} className="scroll-mt-24 text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
        {title}
      </h2>
      {children ? <div className="mt-3 text-base text-muted sm:text-lg">{children}</div> : null}
    </div>
  );
}

export function ExternalLink({ href, children, className = "link" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} rel="noopener noreferrer" className={className}>
      {children}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (external site)</span>
    </a>
  );
}

export const inputClass =
  "block w-full rounded-md border border-line-strong bg-page px-3 py-2 text-base text-ink placeholder:text-muted";

export const labelClass = "mb-1.5 block text-sm font-medium";

export const buttonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-line-strong bg-page px-3.5 py-2 text-sm font-medium text-ink hover:bg-raised";

export const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-base font-semibold text-accent-ink hover:opacity-90";

export const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line-strong bg-page px-4 py-2.5 text-base font-semibold text-ink hover:bg-raised";

export const cardClass = "rounded-lg border border-line bg-page p-4 sm:p-5";

/** The panel that holds the filters of an explorer, so that every page's controls sit in the same place. */
export const toolbarClass = "rounded-lg border border-line bg-surface p-4 sm:p-5";

/** Title link of a card whose whole area is clickable: no underline at rest, underlined on hover and focus. */
export const cardTitleLinkClass =
  "text-ink decoration-1 underline-offset-[0.18em] after:absolute after:inset-0 after:content-[''] group-hover:underline group-focus-within:underline";

/** The summary line of a details element: looks and behaves like an in-page link. */
export const disclosureClass =
  "inline-block cursor-pointer py-0.5 text-accent underline decoration-1 underline-offset-[0.18em] hover:decoration-2";

/**
 * The "How to read this page" panel at the top of every tool page: collapsed by default, a few lines
 * of plain-language help, and links to the matching section of the guide and to its glossary.
 */
export function PageHelp({
  guideHref,
  guideLabel,
  children,
}: {
  /** The section of /guide/ that explains this page in depth, for example "/guide/#read-matrix". */
  guideHref: string;
  /** The text of that link, for example "Reading the matrix". */
  guideLabel: string;
  children: ReactNode;
}) {
  return (
    <details className="group max-w-3xl" data-testid="page-help">
      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-md border border-line-strong bg-page px-3 py-2 text-sm font-medium text-ink hover:bg-raised [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-ink"
        >
          ?
        </span>
        How to read this page
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </summary>
      <div className="mt-2 rounded-lg border border-line bg-page p-4 text-sm leading-relaxed" data-testid="page-help-body">
        <div className="space-y-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">{children}</div>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3">
          <Link href={guideHref} className="link inline-block py-1 font-medium" data-testid="page-help-guide-link">
            Guide: {guideLabel}
          </Link>
          <Link href="/guide/#glossary" className="link inline-block py-1">
            Glossary of terms
          </Link>
        </p>
      </div>
    </details>
  );
}
