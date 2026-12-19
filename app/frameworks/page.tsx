import type { Metadata } from "next";
import FrameworksList from "@/components/FrameworksList";
import { PageBody, PageHeader } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Frameworks",
  description: "The AI governance frameworks in the crosswalk, with version, status, and source for each.",
};

export default function FrameworksPage() {
  const { frameworks } = getCrosswalk();
  return (
    <>
      <PageHeader
        title="Frameworks"
        intro="Pick a framework to see its requirements and the canonical controls each one maps to. Version, status, and source were checked against the publisher on the retrieval date shown."
      />
      <PageBody>
        <FrameworksList frameworks={frameworks} />
      </PageBody>
    </>
  );
}
