import type { Metadata } from "next";
import RisksExplorer from "@/components/RisksExplorer";
import { PageBody, PageHeader, PageHelp, SectionTabs } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "AI risks",
  description: "AI risks by dimension, with lifecycle stages, the ABS top risk tag, and the canonical controls that mitigate each risk.",
};

export default function RisksPage() {
  const cw = getCrosswalk();
  return (
    <>
      <PageHeader
        title="AI risks"
        tabs={<SectionTabs section="controls" current="/risks/" />}
        intro="AI risks grouped by dimension, each with the lifecycle stages at which it arises and the canonical controls that mitigate it."
      >
        <PageHelp guideHref="/guide/#read-risks" guideLabel="reading the risk taxonomy">
          <ul>
            <li>
              Each risk comes from a framework&rsquo;s own taxonomy and shows the lifecycle stages at which it arises, whether
              it carries the ABS top risk tag, and the canonical controls that mitigate it.
            </li>
            <li>Narrow the list by dimension, ABS top risk, or lifecycle stage. Your filters are kept in the address bar.</li>
            <li>
              Risk to control mappings are this project&rsquo;s judgement unless marked official. They do not feed the
              coverage or gap figures.
            </li>
          </ul>
        </PageHelp>
      </PageHeader>
      <PageBody>
        <RisksExplorer
          taxonomies={cw.risk_taxonomies}
          stages={cw.lifecycle_stages}
          controls={cw.controls.map(({ id, title }) => ({ id, title }))}
          frameworks={cw.frameworks.map(({ id, short_name }) => ({ id, short_name }))}
        />
      </PageBody>
    </>
  );
}
