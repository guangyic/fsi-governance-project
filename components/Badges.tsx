// Consistent badges. Each one carries a text label, and where a state needs attention a symbol too,
// so that nothing depends on colour alone.
import type { ReactNode } from "react";
import type {
  Confidence,
  FrameworkNature,
  FrameworkStatus,
  LifecycleStage,
  MappingOrigin,
  Relationship,
  ReviewStatus,
  RiskTier,
  Verification,
} from "@/lib/types";
import { COVERAGE_LABEL, GAP_STATUS_LABEL, type CoverageLevel, type GapStatus } from "@/lib/crosswalk";

type Tone = "neutral" | "good" | "info" | "warn" | "bad";

export function Badge({
  tone = "neutral",
  children,
  title,
  testId,
}: {
  tone?: Tone;
  children: ReactNode;
  title?: string;
  testId?: string;
}) {
  return (
    <span
      title={title}
      data-testid={testId}
      className={`tone-${tone} inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium leading-5 whitespace-nowrap`}
    >
      {children}
    </span>
  );
}

function Symbol({ children }: { children: ReactNode }) {
  return <span aria-hidden="true">{children}</span>;
}

const STATUS: Record<FrameworkStatus, { tone: Tone; label: string }> = {
  final: { tone: "good", label: "Final" },
  consultation: { tone: "warn", label: "Consultation" },
  superseded: { tone: "bad", label: "Superseded" },
};

export function StatusBadge({ status }: { status: FrameworkStatus }) {
  const s = STATUS[status];
  return (
    <Badge tone={s.tone}>
      <span className="sr-only">Status: </span>
      {s.label}
    </Badge>
  );
}

export const NATURE_LABEL: Record<FrameworkNature, string> = {
  regulation: "Regulation",
  "supervisory-guidance": "Supervisory guidance",
  "voluntary-framework": "Voluntary framework",
  standard: "Standard",
  "industry-guidance": "Industry guidance",
};

export function NatureBadge({ nature }: { nature: FrameworkNature }) {
  return <Badge>{NATURE_LABEL[nature]}</Badge>;
}

export const RELATIONSHIP_LABEL: Record<Relationship, string> = {
  equivalent: "Equivalent",
  broader: "Broader",
  narrower: "Narrower",
  partial: "Partial",
  related: "Related",
};

const RELATIONSHIP_TONE: Record<Relationship, Tone> = {
  equivalent: "good",
  broader: "good",
  narrower: "info",
  partial: "info",
  related: "neutral",
};

export function RelationshipBadge({ relationship }: { relationship: Relationship }) {
  return (
    <Badge tone={RELATIONSHIP_TONE[relationship]}>
      <span className="sr-only">Relationship: </span>
      {RELATIONSHIP_LABEL[relationship]}
    </Badge>
  );
}

const CONFIDENCE_TONE: Record<Confidence, Tone> = { high: "good", medium: "info", low: "warn" };

export function ConfidenceBadge({ confidence }: { confidence: Confidence }) {
  return <Badge tone={CONFIDENCE_TONE[confidence]}>Confidence: {confidence}</Badge>;
}

const REVIEW: Record<ReviewStatus, { tone: Tone; label: string; symbol?: string }> = {
  agreed: { tone: "good", label: "Review: agreed", symbol: "\u2713" },
  unreviewed: { tone: "neutral", label: "Review: not yet reviewed" },
  disputed: { tone: "bad", label: "Review: disputed", symbol: "\u26A0" },
};

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  const r = REVIEW[status];
  return (
    <Badge
      tone={r.tone}
      title={
        status === "disputed"
          ? "The independent reviewer disagreed with this mapping. It awaits a decision by the maintainer."
          : undefined
      }
    >
      {r.symbol ? <Symbol>{r.symbol}</Symbol> : null}
      {r.label}
    </Badge>
  );
}

const VERIFICATION: Record<Verification, { tone: Tone; label: string }> = {
  primary: { tone: "good", label: "Checked: primary source" },
  secondary: { tone: "info", label: "Checked: secondary source" },
  unverified: { tone: "warn", label: "Unverified" },
};

export function VerificationBadge({ verification }: { verification: Verification }) {
  const v = VERIFICATION[verification];
  return <Badge tone={v.tone}>{v.label}</Badge>;
}

/** Drawn rather than typed, so that the shapes look the same in every font. */
export function CoverageIcon({ level, className = "h-3 w-3" }: { level: CoverageLevel; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className={`${className} shrink-0`}>
      {level === "full" ? <circle cx="6" cy="6" r="5" fill="currentColor" /> : null}
      {level === "partial" ? (
        <>
          <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6 1.75a4.25 4.25 0 0 0 0 8.5z" fill="currentColor" />
        </>
      ) : null}
      {level === "related" ? <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" /> : null}
      {level === "none" ? <path d="M3 6h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /> : null}
    </svg>
  );
}

export function CoverageBadge({ level, prefix }: { level: CoverageLevel; prefix?: string }) {
  return (
    <span
      className={`cov-${level} inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium leading-5 whitespace-nowrap`}
    >
      <CoverageIcon level={level} />
      {prefix ? `${prefix} ` : null}
      {COVERAGE_LABEL[level]}
    </span>
  );
}

const GAP: Record<GapStatus, { tone: Tone; symbol: ReactNode }> = {
  gap: { tone: "bad", symbol: "\u2715" },
  "partly-covered": { tone: "warn", symbol: <CoverageIcon level="partial" /> },
  covered: { tone: "good", symbol: "\u2713" },
  "not-assessed": { tone: "neutral", symbol: "?" },
};

export function GapBadge({ status }: { status: GapStatus }) {
  const g = GAP[status];
  return (
    <Badge tone={g.tone}>
      <Symbol>{g.symbol}</Symbol>
      {GAP_STATUS_LABEL[status]}
    </Badge>
  );
}

const TIERS: RiskTier[] = ["low", "medium", "high"];

/** Shows all three tiers and says, in text, which ones the control applies to. */
export function RiskTiers({ tiers }: { tiers: RiskTier[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {TIERS.map((t) => {
        const applies = tiers.includes(t);
        return (
          <li key={t}>
            <Badge tone={applies ? "info" : "neutral"}>
              <Symbol>{applies ? "\u2713" : "\u2715"}</Symbol>
              <span className={applies ? "" : "line-through"}>
                <span className="capitalize">{t}</span>
              </span>
              <span className="sr-only">{applies ? " tier: applies" : " tier: does not apply"}</span>
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}

const ORIGIN: Record<MappingOrigin, { tone: Tone; label: string; symbol: string; title: string }> = {
  official: {
    tone: "info",
    label: "Origin: official",
    symbol: "\u25C6",
    title: "Published by the framework's own authors and imported as stated.",
  },
  analyst: {
    tone: "neutral",
    label: "Origin: analyst",
    symbol: "\u25C7",
    title: "This project's own judgement.",
  },
};

export function OriginBadge({ origin }: { origin: MappingOrigin }) {
  const o = ORIGIN[origin];
  return (
    <Badge tone={o.tone} title={o.title}>
      <Symbol>{o.symbol}</Symbol>
      {o.label}
    </Badge>
  );
}

export function TopRiskBadge() {
  return (
    <Badge tone="warn" testId="top-risk-badge">
      <Symbol>{"\u25B2"}</Symbol>
      ABS top risk
    </Badge>
  );
}

/** Lifecycle stage tags. An item with no tags is shown as "Not stage specific". */
export function StageTags({ stages }: { stages: Pick<LifecycleStage, "id" | "number" | "name">[] }) {
  if (stages.length === 0) {
    return <span className="text-sm text-muted">Not stage specific</span>;
  }
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Lifecycle stages">
      {stages.map((s) => (
        <li key={s.id}>
          <span className="inline-flex items-center gap-1.5 rounded border border-line-strong px-2 py-0.5 text-xs font-medium leading-5">
            <span className="tabular-nums">
              <span className="sr-only">Stage </span>
              {s.number}
            </span>
            {s.name}
          </span>
        </li>
      ))}
    </ul>
  );
}
