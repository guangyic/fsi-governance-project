"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo, containerClass } from "@/components/ui";
import { REFERENCE_NAV_ITEMS, SITE_NAME, TOOL_NAV_ITEMS } from "@/lib/site";

/** Help and reference pages sit apart from the explorer tools in the navigation. */
const TOOLS = TOOL_NAV_ITEMS;
const REFERENCE_ITEMS = REFERENCE_NAV_ITEMS;

export default function Header() {
  const pathname = usePathname() ?? "/";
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

  const item = ({ href, label }: { href: string; label: string }) => {
    const active = pathname === href || pathname.startsWith(href);
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          onClick={() => setOpen(false)}
          className={`relative flex min-h-11 items-center whitespace-nowrap rounded-md px-3 text-sm font-medium lg:min-h-16 lg:rounded-none lg:px-2.5 xl:px-3 ${
            active
              ? "bg-raised text-ink lg:bg-transparent"
              : "text-muted hover:bg-raised hover:text-ink lg:hover:bg-transparent"
          }`}
        >
          {/* The bar marks the current section by shape as well as colour. */}
          <span
            aria-hidden="true"
            className={`absolute bottom-2 left-0 top-2 w-[3px] rounded-full lg:bottom-0 lg:left-2.5 lg:right-2.5 lg:top-auto lg:h-[3px] lg:w-auto lg:rounded-none lg:rounded-t xl:left-3 xl:right-3 ${
              active ? "bg-accent" : "bg-transparent"
            }`}
          />
          {label}
        </Link>
      </li>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page/95 backdrop-blur supports-[backdrop-filter]:bg-page/85">
      <div className={`${containerClass} flex flex-wrap items-center justify-between gap-x-4 sm:gap-x-6 lg:flex-nowrap`}>
        {/* Below lg the name may wrap onto two lines rather than push the Menu button onto a row of its own, so
            the header keeps one height (the guide's sticky navigation sits directly under it). */}
        <Link
          href="/"
          className="flex min-h-14 min-w-0 flex-1 basis-0 items-center gap-2.5 py-2 font-semibold leading-tight tracking-tight text-ink lg:min-h-16 lg:flex-initial lg:basis-auto"
        >
          <Logo />
          {/* Between the lg and xl breakpoints the full navigation needs the room, so only the mark shows. */}
          <span className="text-[15px] sm:text-base lg:sr-only xl:not-sr-only">{SITE_NAME}</span>
        </Link>

        <button
          type="button"
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md border border-line-strong bg-page px-3 text-sm font-medium lg:hidden"
          aria-expanded={open}
          aria-controls="primary-nav-list"
          onClick={() => setOpen((v) => !v)}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M4 4l12 12M16 4L4 16" /> : <path d="M3 5h14M3 10h14M3 15h14" />}
          </svg>
          Menu
        </button>

        <nav aria-label="Primary" className="w-full lg:w-auto">
          <div
            id="primary-nav-list"
            className={`${open ? "flex" : "hidden"} flex-col gap-2 border-t border-line py-3 lg:flex lg:flex-row lg:items-center lg:gap-0 lg:border-0 lg:py-0`}
          >
            <ul className="flex flex-col gap-0.5 lg:flex-row lg:gap-0">{TOOLS.map(item)}</ul>
            <span aria-hidden="true" className="hidden h-5 w-px bg-line lg:mx-2 lg:block xl:mx-3" />
            <ul className="flex flex-col gap-0.5 border-t border-line pt-2 lg:flex-row lg:gap-0 lg:border-0 lg:pt-0">
              {REFERENCE_ITEMS.map(item)}
            </ul>
          </div>
        </nav>
      </div>
    </header>
  );
}
