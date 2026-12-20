import type { Metadata } from "next";
import PrimitivesDemo from "@/components/PrimitivesDemo";
import { Disclosure, ExpandAll, ExpandableRow, PageBody, PageHeader, SectionTabs } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

// A page for the end-to-end tests of the shared interface primitives. No navigation links here.
export const metadata: Metadata = {
  title: "Interface primitives",
  description: "Test page for the shared interface components of the crosswalk. Not part of the tools.",
};

export default function PrimitivesPage() {
  const cw = getCrosswalk();
  const controls = cw.controls.slice(0, 8);
  return (
    <>
      <PageHeader
        title="Interface primitives"
        intro="The project's automated tests use this page. It is not one of the tools."
        tabs={<SectionTabs section="compare" current="/matrix/" />}
      />
      <PageBody className="space-y-10">
        <section aria-labelledby="demo-disclosures" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="demo-disclosures" className="text-2xl font-semibold">
              Disclosures
            </h2>
            <ExpandAll target="demo-sections" testId="demo-sections-expand" />
          </div>
          <div id="demo-sections" className="space-y-3">
            <Disclosure id="demo-section-one" title="First section" count={controls.length} level={3} testId="demo-section">
              <ul className="divide-y divide-line">
                {controls.slice(0, 3).map((c) => (
                  <li key={c.id}>
                    <ExpandableRow id={`nested-${c.id}`} testId="nested-row" summary={<span className="font-medium">{c.title}</span>}>
                      <p className="text-sm" id={`nested-body-${c.id}`}>
                        {c.summary}
                      </p>
                    </ExpandableRow>
                  </li>
                ))}
              </ul>
            </Disclosure>
            <Disclosure id="demo-section-two" title="Second section" level={3} variant="plain" testId="demo-section">
              <p>{cw.domains[0]?.description}</p>
            </Disclosure>
          </div>
        </section>

        <section aria-labelledby="demo-filters" className="space-y-3">
          <h2 id="demo-filters" className="text-2xl font-semibold">
            Filters and rows
          </h2>
          <PrimitivesDemo
            controls={controls.map(({ id, title, summary, lifecycle_stages }) => ({ id, title, summary, lifecycle_stages }))}
            stages={cw.lifecycle_stages}
          />
        </section>
      </PageBody>
    </>
  );
}
