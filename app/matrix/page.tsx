import type { Metadata } from "next";
import MatrixExplorer from "@/components/MatrixExplorer";
import { PageBody, PageHeader, PageHelp, SectionTabs } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Compare frameworks",
  description: "Canonical controls by frameworks: which frameworks cover which controls, with coverage percentages.",
};

export default function MatrixPage() {
  const cw = getCrosswalk();
  return (
    <>
      <PageHeader
        title="Compare frameworks"
        tabs={<SectionTabs section="compare" current="/matrix/" />}
        intro="Canonical controls against frameworks. Each cell shows the strongest mapping from that framework to the control."
      >
        <PageHelp guideHref="/guide/#read-matrix" guideLabel="reading the matrix">
          <ul>
            <li>
              Each row is a canonical control and each column a framework. A cell shows how strongly that framework calls
              for the control: Full, Partial, Related only (does not count), or blank for no mapping.
            </li>
            <li>
              The percentage under each framework is its coverage: the share of the controls shown that it maps to in full or
              in part. Filtering changes the controls shown, so it changes the percentages.
            </li>
            <li>
              Select a cell to see the requirements behind it. Your filters are kept in the address bar, so you can share
              the view.
            </li>
          </ul>
        </PageHelp>
      </PageHeader>
      <PageBody>
        <MatrixExplorer
          frameworks={cw.frameworks.map(({ id, name, short_name, fsi_lens }) => ({ id, name, short_name, fsi_lens }))}
          domains={cw.domains}
          controls={cw.controls.map(({ id, domain, title, lifecycle_stages }) => ({ id, domain, title, lifecycle_stages }))}
          stages={cw.lifecycle_stages}
          mappings={cw.mappings.map(({ framework_id, control_id, relationship }) => ({ framework_id, control_id, relationship }))}
        />
      </PageBody>
    </>
  );
}
