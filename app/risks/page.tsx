import type { Metadata } from "next";
import RisksExplorer from "@/components/RisksExplorer";
import { PageBody, PageHeader, PageHelp, SectionTabs } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "AI risks",
  description: "AI risks by dimension, with lifecycle stages, the ABS top risk tag, and the controls that mitigate each risk.",
};

export default function RisksPage() {
  const cw = getCrosswalk();
  return (
    <>
      <PageHeader
        title="AI risks"
        tabs={<SectionTabs section="controls" current="/risks/" />}
        intro="AI risks by dimension, with the controls that mitigate each one. Open a risk for its notes and the reason for each control."
      >
        <PageHelp guideHref="/guide/#read-risks" guideLabel="reading the risk taxonomy">
          <ul>
            <li>Each risk comes from a framework&rsquo;s own taxonomy, with its lifecycle stages and any ABS top risk tag.</li>
            <li>The address bar keeps your filters.</li>
            <li>
              Risk-to-control mappings are analyst judgement unless labelled official. They do not count towards the coverage
              or gap figures.
            </li>
          </ul>
        </PageHelp>
      </PageHeader>
      <PageBody className="pt-5! sm:pt-6!">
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
