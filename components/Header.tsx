"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo, containerClass } from "@/components/ui";
import { NAV_ITEMS, SITE_NAME, SITE_SHORT_NAME, activeNavItem } from "@/lib/site";

/**
 * The site header: the logo and short name, then the five navigation items. From md (768px) up the
 * items sit on the same row as the name; below md they open from a Menu button, so the header is one
 * row at every width. Compare is current on /matrix/ and /gap/, Controls on /controls/ and /risks/,
 * and Frameworks on every framework page (see NAV_ITEMS in lib/site.ts).
 */
export default function Header() {
  const pathname = usePathname() ?? "/";
  const current = activeNavItem(pathname);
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
          <Logo />
          <span className="whitespace-nowrap text-[15px] sm:text-base" title={SITE_NAME}>
            {SITE_SHORT_NAME}
          </span>
          <span className="sr-only">: home</span>
        </Link>

        <button
          type="button"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md border border-line-strong bg-page px-2.5 text-sm font-medium md:hidden"
          aria-expanded={open}
          aria-controls="primary-nav-list"
          onClick={() => setOpen((v) => !v)}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M4 4l12 12M16 4L4 16" /> : <path d="M3 5h14M3 10h14M3 15h14" />}
          </svg>
          {/* Below 360px only the icon shows; the word stays as the accessible name. */}
          <span className="max-[359px]:sr-only">Menu</span>
        </button>

        <nav aria-label="Primary" className="w-full md:w-auto">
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
      </div>
    </header>
  );
}
