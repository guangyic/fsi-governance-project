import type { Metadata } from "next";
import MatrixExplorer from "@/components/MatrixExplorer";
import { PageHeader, PageHelp, SectionTabs, containerClass } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Compare frameworks",
  description: "Controls by framework: which frameworks cover which controls, how many agree on each, and coverage percentages.",
};

export default function MatrixPage() {
  const cw = getCrosswalk();
  return (
    <>
      <PageHeader
        title="Compare frameworks"
        tabs={<SectionTabs section="compare" current="/matrix/" />}
        intro={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <p>See how strongly each framework calls for each control.</p>
            <div className="text-ink">
              <PageHelp guideHref="/guide/#read-matrix" guideLabel="reading the matrix">
                <ul>
                  <li>Each row is a control and each column a framework. The legend names the cell levels.</li>
                  <li>
                    The “Frameworks” column counts the frameworks shown that cover the control in full or in part. Select
                    its header, or choose a sort order, to rank by it.
                  </li>
                  <li>Filters change the controls shown, and so the percentages. Select a cell to see its requirements.</li>
                </ul>
              </PageHelp>
            </div>
          </div>
        }
      />
      <div className={`${containerClass} pb-10 pt-4 sm:pt-5`} data-testid="compare-body">
        <MatrixExplorer
          frameworks={cw.frameworks.map(({ id, name, short_name, fsi_lens }) => ({ id, name, short_name, fsi_lens }))}
          domains={cw.domains}
          controls={cw.controls.map(({ id, domain, title, lifecycle_stages }) => ({ id, domain, title, lifecycle_stages }))}
          stages={cw.lifecycle_stages}
          mappings={cw.mappings.map(({ framework_id, control_id, relationship }) => ({ framework_id, control_id, relationship }))}
        />
      </div>
    </>
  );
}
