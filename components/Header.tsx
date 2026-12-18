"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV_ITEMS, SITE_NAME } from "@/lib/site";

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

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 px-4 sm:px-6 lg:gap-x-6">
        <Link href="/" className="flex min-h-14 items-center gap-2.5 py-2 font-semibold tracking-tight text-ink">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-accent" fill="currentColor">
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
          <span className="text-[15px] sm:text-base">{SITE_NAME}</span>
        </Link>

        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-2 rounded-md border border-line-strong bg-page px-3 text-sm font-medium lg:hidden"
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
          <ul
            id="primary-nav-list"
            className={`${open ? "flex" : "hidden"} flex-col gap-1 pb-3 lg:flex lg:flex-row lg:items-center lg:pb-0`}
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`flex min-h-10 items-center rounded-md px-3 text-sm font-medium hover:bg-raised ${
                      active ? "bg-raised text-ink underline decoration-2 underline-offset-8" : "text-muted hover:text-ink"
                    }`}
                  >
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
