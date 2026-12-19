import type { Metadata } from "next";
import GapExplorer from "@/components/GapExplorer";
import { PageBody, PageHeader } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Gap analysis",
  description: "Pick a baseline framework and a target framework, and see which target requirements the baseline does not cover.",
};

export default function GapPage() {
  const cw = getCrosswalk();
  return (
    <>
      <PageHeader
        title="Gap analysis"
        intro="If you already meet one framework, what would another ask of you in addition? Pick a baseline and a target. The address of this page updates with your selection, so you can share the result."
      />
      <PageBody>
        <GapExplorer
          frameworks={cw.frameworks.map(({ id, name, short_name, fsi_lens }) => ({ id, name, short_name, fsi_lens }))}
          controls={cw.controls.map(({ id, title }) => ({ id, title }))}
          requirements={cw.requirements.map(({ id, framework_id, ref, title, summary }) => ({ id, framework_id, ref, title, summary }))}
          mappings={cw.mappings.map(({ framework_id, requirement_id, control_id, relationship }) => ({
            framework_id,
            requirement_id,
            control_id,
            relationship,
          }))}
        />
      </PageBody>
    </>
  );
}
