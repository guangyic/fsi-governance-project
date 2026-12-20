import type { Metadata } from "next";
import ControlsExplorer from "@/components/ControlsExplorer";
import { PageBody, PageHeader, PageHelp, SectionTabs } from "@/components/ui";
import { mappingsForControl } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Control library",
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
        title="Control library"
        tabs={<SectionTabs section="controls" current="/controls/" />}
        intro={`The ${cw.controls.length} controls that every framework requirement is mapped to, in ${cw.domains.length} domains. Select a control to see its evidence examples and all of its mappings.`}
      >
        <PageHelp guideHref="/guide/#read-controls" guideLabel="reading a control">
          <ul>
            <li>
              The canonical controls are this project&rsquo;s shared yardstick. Every framework requirement is mapped to
              them, and frameworks are compared through them.
            </li>
            <li>
              Each control shows the risk tiers at which it is normally expected (an illustrative low, medium, and high
              scale), its lifecycle stages, and how many frameworks map to it.
            </li>
            <li>Open a control for its evidence examples and every framework&rsquo;s mapping to it.</li>
          </ul>
        </PageHelp>
      </PageHeader>
      <PageBody>
        <ControlsExplorer domains={cw.domains} controls={controls} stages={cw.lifecycle_stages} />
      </PageBody>
    </>
  );
}
