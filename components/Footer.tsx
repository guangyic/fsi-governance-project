import Link from "next/link";
import { formatDate } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import {
  ABOUT_PATH,
  AUTHOR_LINKEDIN_URL,
  AUTHOR_NAME,
  AUTHOR_URL,
  GUIDE_PATH,
  ISSUES_URL,
  REPO_URL,
  SITE_NAME,
  TOOL_NAV_ITEMS,
} from "@/lib/site";
import { ExternalLink, Logo, containerClass } from "./ui";

const LEARN_ITEMS = [
  { href: GUIDE_PATH, label: "How to use" },
  { href: "/methodology/", label: "Methodology" },
  { href: "/methodology/#limitations", label: "Known limitations" },
  { href: ABOUT_PATH, label: "About" },
];

export default function Footer() {
  const { data_as_of, schema_version } = getCrosswalk();
  return (
    <footer className="mt-12 border-t border-line bg-surface text-sm">
      <div className={`${containerClass} grid grid-cols-1 gap-8 py-10 sm:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-10`}>
        <div className="space-y-3 sm:col-span-3 lg:col-span-1">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Logo className="h-5 w-5" />
            {SITE_NAME}
          </p>
          <p className="max-w-xl text-muted">
            <strong className="text-ink">Not legal advice.</strong> The mappings are analyst judgement, drafted with AI
            assistance, and are not endorsed by any regulator or standards body. Check the source documents before you
            rely on anything here. See the{" "}
            <Link href="/methodology/" className="link">
              methodology
            </Link>
            .
          </p>
        </div>

        <div>
          <h2 className="font-semibold text-ink">Explore</h2>
          <ul className="mt-2 space-y-0.5">
            {TOOL_NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="link inline-block py-1">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-semibold text-ink">Learn</h2>
          <ul className="mt-2 space-y-0.5">
            {LEARN_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="link inline-block py-1">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-semibold text-ink">Data</h2>
          <ul className="mt-2 space-y-0.5">
            <li>
              <Link href="/downloads/" className="link inline-block py-1">
                Download the data
              </Link>
            </li>
            {REPO_URL ? (
              <>
                <li>
                  <ExternalLink href={REPO_URL} className="link inline-block py-1">
                    Source repository
                  </ExternalLink>
                </li>
                <li>
                  <ExternalLink href={ISSUES_URL} className="link inline-block py-1">
                    Report an error
                  </ExternalLink>
                </li>
              </>
            ) : null}
          </ul>
          <p className="mt-3 text-muted">
            Data as of {formatDate(data_as_of)}.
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
