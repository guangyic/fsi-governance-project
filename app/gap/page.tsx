import type { Metadata } from "next";
import GapExplorer from "@/components/GapExplorer";
import { PageHeader, SectionTabs, containerClass } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Compare two frameworks",
  description: "Choose a framework you already follow and one you want to check, and see what the second asks for that the first does not cover.",
};

export default function GapPage() {
  const cw = getCrosswalk();
  return (
    <>
      <PageHeader
        title="Compare two frameworks"
        tabs={<SectionTabs section="compare" current="/gap/" />}
        intro="See what a framework you want to check asks for that the one you already follow does not cover."
      />
      <div className={`${containerClass} pb-10 pt-4 sm:pt-5`} data-testid="compare-body">
        <GapExplorer
          frameworks={cw.frameworks.map(({ id, name, short_name, fsi_lens }) => ({ id, name, short_name, fsi_lens }))}
          controls={cw.controls.map(({ id, title }) => ({ id, title }))}
          requirements={cw.requirements.map(({ id, framework_id, ref, title, summary }) => ({ id, framework_id, ref, title, summary }))}
          mappings={cw.mappings.map(
            ({ framework_id, requirement_id, control_id, relationship, rationale, confidence, review_status, mapping_origin }) => ({
              framework_id,
              requirement_id,
              control_id,
              relationship,
              confidence,
              review_status,
              mapping_origin,
              // The gap rule ignores "related" mappings, so their rationale is never shown here.
              ...(relationship === "related" ? {} : { rationale }),
            }),
          )}
        />
      </div>
    </>
  );
}
