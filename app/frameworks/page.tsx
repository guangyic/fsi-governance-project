import type { Metadata } from "next";
import FrameworksList from "@/components/FrameworksList";
import { PageBody, PageHeader } from "@/components/ui";
import { buildCoverageIndex, frameworkCoverage } from "@/lib/crosswalk";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Frameworks",
  description: "The AI governance frameworks in the crosswalk, with version, status, and source for each.",
};

export default function FrameworksPage() {
  const { frameworks, mappings, controls } = getCrosswalk();
  const index = buildCoverageIndex(mappings);
  const coverage = Object.fromEntries(frameworks.map((f) => [f.id, frameworkCoverage(index, f.id, controls).percent]));
  return (
    <>
      <PageHeader
        title="Frameworks"
        intro="Choose a framework to read its requirements and the canonical controls they map to. Coverage is not compliance."
      />
      <PageBody>
        <FrameworksList frameworks={frameworks} coverage={coverage} />
      </PageBody>
    </>
  );
}
