import type { Metadata } from "next";
import ControlsExplorer from "@/components/ControlsExplorer";
import { PageBody, PageHeader, SectionTabs } from "@/components/ui";
import { CONTROL_SORTS, buildCoverageIndex, controlAgreement, sortControlsByAgreement, type ControlSort } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Control library",
  description: "The control library by domain, with how many of the frameworks cover each control.",
};

export default function ControlsPage() {
  const cw = getCrosswalk();
  const index = buildCoverageIndex(cw.mappings);
  const controls = cw.controls.map((c) => ({
    id: c.id,
    domain: c.domain,
    title: c.title,
    summary: c.summary,
    lifecycle_stages: c.lifecycle_stages,
    covering: controlAgreement(index, cw.frameworks, c.id).covering,
  }));
  // The three orders are computed here, so the page ships ids rather than every mapping.
  const orders = Object.fromEntries(
    CONTROL_SORTS.map((s) => [s.value, sortControlsByAgreement(cw.controls, index, cw.frameworks, s.value).map((c) => c.id)]),
  ) as Record<ControlSort, string[]>;
  return (
    <>
      <PageHeader
        title="Control library"
        tabs={<SectionTabs section="controls" current="/controls/" />}
        intro={`The ${cw.controls.length} controls, in ${cw.domains.length} domains, that the crosswalk maps framework requirements to. Select a control for its evidence examples and mappings.`}
      />
      <PageBody className="pt-5! sm:pt-6!">
        <ControlsExplorer
          domains={cw.domains}
          controls={controls}
          stages={cw.lifecycle_stages}
          frameworkCount={cw.frameworks.length}
          orders={orders}
        />
      </PageBody>
    </>
  );
}
