import type { Metadata } from "next";
import FrameworksList from "@/components/FrameworksList";
import { PageBody, PageHeader, PageHelp } from "@/components/ui";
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
      >
        <PageHelp guideHref="/guide/#read-frameworks" guideLabel="reading a framework">
          <ul>
            <li>
              Each entry is one framework, with its status (final, consultation, or superseded), what kind of document it
              is, and the date its source was last checked.
            </li>
            <li>Open a framework to read its requirements and the canonical controls each one maps to.</li>
            <li>Singapore core 5 narrows the list to the core frameworks for financial institutions in Singapore.</li>
          </ul>
        </PageHelp>
      </PageHeader>
      <PageBody>
        <FrameworksList frameworks={frameworks} />
      </PageBody>
    </>
  );
}
