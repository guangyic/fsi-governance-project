import type { ReactNode } from "react";

/**
 * The 3 key figures of a framework page. Like FactList, with a tighter gap and a shorter label on
 * phones, so the 3 figures fit one row at 390px and the search box stays in the first screen.
 */
export function FrameworkStats({
  requirements,
  mappings,
  covered,
}: {
  requirements: number;
  mappings: number;
  covered: ReactNode;
}) {
  const facts: { key: string; value: ReactNode; label: ReactNode }[] = [
    { key: "requirements", value: requirements, label: requirements === 1 ? "Requirement" : "Requirements" },
    { key: "mappings", value: mappings, label: mappings === 1 ? "Mapping" : "Mappings" },
    {
      key: "covered",
      value: covered,
      label: "Controls covered",
    },
  ];
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-3 sm:gap-x-8" data-testid="framework-stats">
      {facts.map((f) => (
        <div key={f.key} className="flex flex-col-reverse">
          <dt className="text-sm text-muted">{f.label}</dt>
          <dd className="text-lg font-semibold tabular-nums sm:text-xl">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
