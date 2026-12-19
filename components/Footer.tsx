import Link from "next/link";
import { formatDate } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";
import { AUTHOR_LINKEDIN_URL, AUTHOR_NAME, AUTHOR_URL, REPO_URL, SITE_NAME } from "@/lib/site";
import { ExternalLink } from "./ui";

export default function Footer() {
  const { data_as_of, schema_version } = getCrosswalk();
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 text-sm text-muted sm:px-6">
        <p className="max-w-3xl">
          <strong className="text-ink">Not legal advice.</strong> The mappings are analyst judgement, drafted with AI
          assistance, and are not endorsed by any regulator or standards body. Check the source documents before you
          rely on anything here. See the{" "}
          <Link href="/methodology/" className="link">
            methodology
          </Link>
          .
        </p>
        <p>
          {SITE_NAME}. Created and maintained by{" "}
          <ExternalLink href={AUTHOR_URL} className="link">
            {AUTHOR_NAME}
          </ExternalLink>{" "}
          (
          <ExternalLink href={AUTHOR_LINKEDIN_URL} className="link">
            LinkedIn
          </ExternalLink>
          ). Data as of {formatDate(data_as_of)}. Schema version {schema_version}.
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          <li>
            <Link href="/downloads/" className="link inline-block py-1">
              Download the data
            </Link>
          </li>
          <li>
            <Link href="/methodology/#limitations" className="link inline-block py-1">
              Known limitations
            </Link>
          </li>
          {REPO_URL ? (
            <li>
              <ExternalLink href={REPO_URL} className="link inline-block py-1">
                Source repository
              </ExternalLink>
            </li>
          ) : null}
        </ul>
      </div>
    </footer>
  );
}
