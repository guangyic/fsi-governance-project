import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/ui";
import { NAV_ITEMS } from "@/lib/site";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <PageHeader
        title="Page not found"
        intro="There is nothing at this address. A framework or control id may have changed, or the link may be mistyped."
      />
      <PageBody>
        <p className="mb-3">Try one of these instead:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <Link href="/" className="link">
              Home
            </Link>
          </li>
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="link">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </PageBody>
    </>
  );
}
