import type { Metadata } from "next";
import ControlsExplorer from "@/components/ControlsExplorer";
import { PageBody, PageHeader } from "@/components/ui";
import { mappingsForControl } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Canonical controls",
  description: "The canonical control library, grouped by domain, with risk tier applicability and mapping counts.",
};

export default function ControlsPage() {
  const cw = getCrosswalk();
  const controls = cw.controls.map((c) => {
    const mappings = mappingsForControl(cw.mappings, c.id);
    return {
      id: c.id,
      domain: c.domain,
      title: c.title,
      summary: c.summary,
      risk_tier_applicability: c.risk_tier_applicability,
      lifecycle_stages: c.lifecycle_stages,
      mapping_count: mappings.length,
      framework_count: new Set(mappings.map((m) => m.framework_id)).size,
    };
  });
  return (
    <>
      <PageHeader
        title="Canonical controls"
        intro={`The ${cw.controls.length} controls that every framework requirement is mapped to, in ${cw.domains.length} domains. Select a control to see its evidence examples and all of its mappings.`}
      />
      <PageBody>
        <ControlsExplorer domains={cw.domains} controls={controls} stages={cw.lifecycle_stages} />
      </PageBody>
    </>
  );
}
