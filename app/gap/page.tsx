import type { Metadata } from "next";
import GapExplorer from "@/components/GapExplorer";
import { PageBody, PageHeader, PageHelp, SectionTabs } from "@/components/ui";
import { getCrosswalk } from "@/lib/data";

export const metadata: Metadata = {
  title: "Compare two frameworks",
  description: "Pick a baseline framework and a target framework, and see which target requirements the baseline does not cover.",
};

export default function GapPage() {
  const cw = getCrosswalk();
  return (
    <>
      <PageHeader
        title="Compare two frameworks"
        tabs={<SectionTabs section="compare" current="/gap/" />}
        intro="If you already meet one framework, what would another ask of you in addition? Pick a baseline and a target. The address of this page updates with your selection, so you can share the result."
      >
        <PageHelp guideHref="/guide/#read-gap" guideLabel="reading the gap analysis">
          <ul>
            <li>
              The baseline is the framework you already meet, and the target is the one you want to meet. Each target
              requirement is compared through the canonical controls it maps to.
            </li>
            <li>
              <strong>Gap</strong>: the baseline covers none of those controls. <strong>Partly covered</strong>: it covers
              some, but not enough. <strong>Covered</strong>: it fully covers all of them and the requirement asks for no
              more. <strong>Not assessed</strong>: there is no control to compare through.
            </li>
            <li>
              Partly covered is the most common result. Covered means the controls overlap, not that you comply.
            </li>
          </ul>
        </PageHelp>
      </PageHeader>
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
