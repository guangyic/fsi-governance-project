"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Logo, containerClass } from "@/components/ui";
import { NAV_ITEMS, SEARCH_PARAM, SEARCH_PATH, SITE_NAME, SITE_SHORT_NAME, activeNavItem, searchHref } from "@/lib/site";

function MagnifierIcon({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.75">
      <circle cx="7" cy="7" r="4.25" />
      <path d="M10.25 10.25L13.5 13.5" />
    </svg>
  );
}

/** Below lg: a 44px link to the search page, drawn like the Menu button. */
function SearchLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href={SEARCH_PATH}
      aria-label="Search"
      data-testid="header-search-link"
      className={`h-11 w-11 shrink-0 items-center justify-center rounded-md border border-line-strong bg-page text-ink hover:bg-raised ${className}`}
    >
      <MagnifierIcon className="h-4 w-4" />
    </Link>
  );
}

/**
 * From lg up: a compact field at the end of the header row. Submitting it opens the search page for the text,
 * or the bare page when it is blank. It is a real GET form, so it works before the page hydrates.
 */
function SearchField() {
  const router = useRouter();
  const [text, setText] = useState("");
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    router.push(searchHref(text));
    setText("");
  };
  return (
    <form role="search" action={SEARCH_PATH} method="get" onSubmit={onSubmit} className="relative hidden shrink-0 lg:block" data-testid="header-search">
      <label htmlFor="header-search-input" className="sr-only">
        Search the site
      </label>
      <MagnifierIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        id="header-search-input"
        type="search"
        name={SEARCH_PARAM}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search"
        autoComplete="off"
        className="block min-h-9 w-44 rounded-md border border-line-strong bg-page py-1 pl-8 pr-2 text-sm text-ink placeholder:text-muted pointer-coarse:min-h-11 xl:w-56"
      />
    </form>
  );
}

/**
 * The site header: the logo and short name, then the five navigation items, then search. From md (768px) up
 * the items sit on the same row as the name; below md they open from a Menu button, so the header is one
 * row at every width. Compare is current on /matrix/ and /gap/, Controls on /controls/ and /risks/,
 * and Frameworks on every framework page (see NAV_ITEMS in lib/site.ts).
 *
 * Search is not a navigation item. From lg (1024px) up it is a field after the items; below lg it is a
 * link to the search page, beside the Menu button below md and after the items from md. The search page
 * has its own box, so there the header shows neither. Below 390px the Menu button shows only its icon, and
 * below 360px the logo hides, so the name, the search link, and the Menu button fit one row at 320px.
 */
export default function Header() {
  const pathname = usePathname() ?? "/";
  const current = activeNavItem(pathname);
  const onSearchPage = (pathname.endsWith("/") ? pathname : `${pathname}/`) === SEARCH_PATH;
  const [open, setOpen] = useState(false);

  // Marks the page as hydrated, for the end-to-end tests.
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page/95 backdrop-blur supports-[backdrop-filter]:bg-page/85">
      <div className={`${containerClass} flex flex-wrap items-center justify-between gap-x-3 sm:gap-x-6 md:flex-nowrap`}>
        <Link
          href="/"
          className="flex min-h-14 min-w-0 items-center gap-2 py-2 font-semibold leading-tight tracking-tight text-ink sm:gap-2.5 md:min-h-16"
        >
          <span className="contents max-[359px]:hidden">
            <Logo />
          </span>
          <span className="whitespace-nowrap text-[15px] sm:text-base" title={SITE_NAME}>
            {SITE_SHORT_NAME}
          </span>
          <span className="sr-only">: home</span>
        </Link>

        <div className="flex shrink-0 items-center gap-1 md:hidden">
          {onSearchPage ? null : <SearchLink className="inline-flex" />}
          <button
            type="button"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md border border-line-strong bg-page px-2.5 text-sm font-medium"
            aria-expanded={open}
            aria-controls="primary-nav-list"
            onClick={() => setOpen((v) => !v)}
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              {open ? <path d="M4 4l12 12M16 4L4 16" /> : <path d="M3 5h14M3 10h14M3 15h14" />}
            </svg>
            {/* Below 390px only the icon shows; the word stays as the accessible name. */}
            <span className="max-[389px]:sr-only">Menu</span>
          </button>
        </div>

        <nav aria-label="Primary" className="w-full md:ml-auto md:w-auto">
          <ul
            id="primary-nav-list"
            className={`${open ? "flex" : "hidden"} flex-col gap-0.5 border-t border-line py-3 md:flex md:flex-row md:gap-0 md:border-0 md:py-0`}
          >
            {NAV_ITEMS.map((item) => {
              const active = item === current;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`relative flex min-h-11 items-center whitespace-nowrap rounded-md px-3 text-sm font-medium md:min-h-16 md:rounded-none md:px-2.5 lg:px-3.5 ${
                      active
                        ? "bg-raised text-ink md:bg-transparent"
                        : "text-muted hover:bg-raised hover:text-ink md:hover:bg-transparent"
                    }`}
                  >
                    {/* The bar marks the current section by shape as well as colour. */}
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-2 left-0 top-2 w-[3px] rounded-full md:bottom-0 md:left-2.5 md:right-2.5 md:top-auto md:h-[3px] md:w-auto md:rounded-none md:rounded-t lg:left-3.5 lg:right-3.5 ${
                        active ? "bg-accent" : "bg-transparent"
                      }`}
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {onSearchPage ? null : (
          <>
            <SearchLink className="hidden md:inline-flex lg:hidden" />
            <SearchField />
          </>
        )}
      </div>
    </header>
  );
}
