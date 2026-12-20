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
        intro="AI risks by dimension, with the controls that mitigate each one. Select a risk for its notes and why each control applies."
        help={
          <PageHelp guideHref="/guide/#read-risks" guideLabel="reading the risk taxonomy">
            <ul>
              <li>Each row shows a risk from the source taxonomy, any ABS top risk tag, and its controls.</li>
              <li>Select a row for the full definition, the lifecycle stages, and why each control applies.</li>
              <li>Risk-to-control mappings do not count towards the coverage or gap figures.</li>
            </ul>
          </PageHelp>
        }
      />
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
