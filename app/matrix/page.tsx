import type { Metadata } from "next";
import MatrixExplorer from "@/components/MatrixExplorer";
import { PageBody, PageHeader } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Coverage matrix",
  description: "Canonical controls by frameworks: which frameworks cover which controls, with coverage percentages.",
};

export default function MatrixPage() {
  const cw = getCrosswalk();
  return (
    <>
      <PageHeader
        title="Coverage matrix"
        intro="Canonical controls against frameworks. Each cell shows the strongest mapping from that framework to the control."
      />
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
