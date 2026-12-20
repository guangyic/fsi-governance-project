import type { ReactNode } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import {
  AUTHOR_LINKEDIN_URL,
  AUTHOR_NAME,
  AUTHOR_URL,
  DISCLAIMER,
  FOOTER_EXPLORE,
  FOOTER_LEARN,
  ISSUES_URL,
  REPO_URL,
  SITE_NAME,
} from "@/lib/site";
import { ExternalLink, Logo, containerClass } from "./ui";

function LinkGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="font-semibold text-ink">{title}</h2>
      <ul className="mt-2 space-y-0.5">{children}</ul>
    </div>
  );
}

/**
 * The site footer: the disclaimer, three link groups (Explore, Learn, Data), the data date and schema
 * version (the only place "Data as of" appears), and the author credit bar.
 */
export default function Footer() {
  const { data_as_of, schema_version } = getCrosswalk();
  const linkClass = "link inline-block py-1";
  return (
    <footer className="mt-12 border-t border-line bg-surface text-sm">
      <div
        className={`${containerClass} grid grid-cols-2 gap-8 py-10 sm:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-10`}
      >
        <div className="col-span-2 space-y-3 sm:col-span-3 lg:col-span-1">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Logo className="h-5 w-5" />
            {SITE_NAME}
          </p>
          <p className="max-w-xl text-muted" data-testid="footer-disclaimer">
            <strong className="text-ink">Not legal advice.</strong> {DISCLAIMER}
          </p>
        </div>

        <LinkGroup title="Explore">
          {FOOTER_EXPLORE.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={linkClass}>
                {item.label}
              </Link>
            </li>
          ))}
        </LinkGroup>

        <LinkGroup title="Learn">
          {FOOTER_LEARN.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={linkClass}>
                {item.label}
              </Link>
            </li>
          ))}
        </LinkGroup>

        <div>
          <LinkGroup title="Data">
            <li>
              <Link href="/downloads/" className={linkClass}>
                Download the data
              </Link>
            </li>
            <li>
              <ExternalLink href={REPO_URL} className={linkClass}>
                Source repository
              </ExternalLink>
            </li>
            <li>
              <ExternalLink href={ISSUES_URL} className={linkClass}>
                Report an error
              </ExternalLink>
            </li>
          </LinkGroup>
          <p className="mt-3 text-muted" data-testid="data-as-of">
            Data as of <time dateTime={data_as_of}>{formatDate(data_as_of)}</time>.
            <br />
            Schema version {schema_version}.
          </p>
        </div>
      </div>
      <div className="border-t border-line">
        <p className={`${containerClass} py-5 text-muted`}>
          {SITE_NAME}. Created and maintained by{" "}
          <ExternalLink href={AUTHOR_URL} className="link">
            {AUTHOR_NAME}
          </ExternalLink>{" "}
          (
          <ExternalLink href={AUTHOR_LINKEDIN_URL} className="link">
            LinkedIn
          </ExternalLink>
          ).
        </p>
      </div>
    </footer>
  );
}
