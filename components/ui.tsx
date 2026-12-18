import type { ReactNode } from "react";
import Link from "next/link";

export function PageHeader({ title, intro, eyebrow }: { title: ReactNode; intro?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="mb-8 max-w-3xl">
      {eyebrow ? <p className="mb-2 text-sm font-medium text-muted">{eyebrow}</p> : null}
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      {intro ? <div className="mt-3 text-lg text-muted">{intro}</div> : null}
    </header>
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

export const buttonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-line-strong bg-page px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface";

export const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-base font-semibold text-accent-ink hover:opacity-90";

export const cardClass = "rounded-lg border border-line bg-page p-4 sm:p-5";
