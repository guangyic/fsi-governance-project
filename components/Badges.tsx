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

/** Not for list level: a "Partial" relationship chip beside a "Partial" coverage badge confuses readers. Prefer MappingFacts. */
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
  unreviewed: { tone: "neutral", label: "Review: none yet" },
  disputed: { tone: "bad", label: "Review: disputed", symbol: "\u26A0" },
};

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  const r = REVIEW[status];
  return (
    <Badge
      tone={r.tone}
      title={
        status === "disputed"
          ? "The reviewer disputed this mapping, and the adjudicator has not yet decided."
          : undefined
      }
    >
      {r.symbol ? <Symbol>{r.symbol}</Symbol> : null}
      {r.label}
    </Badge>
  );
}

const VERIFICATION: Record<Verification, { tone: Tone; label: string }> = {
  primary: { tone: "good", label: "Verified: primary source" },
  secondary: { tone: "info", label: "Verified: secondary only" },
  unverified: { tone: "warn", label: "Not verified" },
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

/**
 * CoverageBadge: the only strength indicator at list level (spec rule 4). Shows the coverage level in
 * the site's one vocabulary: Full, Partial, Related only, or No mapping, with a drawn symbol so it does
 * not rely on colour. Never put a RelationshipBadge next to it: the relationship type belongs in the
 * expanded detail as plain text ("Type: narrower", see MappingFacts).
 */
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
    title: "The framework's own authors published this, and the project imported it as stated.",
  },
  analyst: {
    tone: "neutral",
    label: "Origin: analyst",
    symbol: "\u25C7",
    title: "The project's own judgement.",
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

// ---------------------------------------------------------------- Badge policy (spec rule 4)

/**
 * ExceptionBadges: renders only the exceptions that rule 4 allows at list level, in this order:
 * non-final framework status, Disputed, Low confidence, Secondary source (verification secondary or
 * unverified), Not mapped, and ABS top risk. Pass whatever the item has; everything that is the
 * default (final, agreed, unreviewed, medium or high confidence, primary source, mapped, not a top risk)
 * renders nothing. With no exception it renders nothing at all, so no empty wrapper appears.
 *
 * Accessibility: each badge has a text label (and a symbol where it needs attention); nothing
 * relies on colour. The group is a plain span, so badges read inline with the row.
 */
export function ExceptionBadges({
  status,
  review_status,
  confidence,
  verification,
  unmapped = false,
  abs_top_risk = false,
}: {
  status?: FrameworkStatus;
  review_status?: ReviewStatus;
  confidence?: Confidence;
  verification?: Verification;
  unmapped?: boolean;
  abs_top_risk?: boolean;
}) {
  const badges: ReactNode[] = [];
  if (status && status !== "final") badges.push(<StatusBadge key="status" status={status} />);
  if (review_status === "disputed") badges.push(<ReviewBadge key="review" status="disputed" />);
  if (confidence === "low") badges.push(<ConfidenceBadge key="confidence" confidence="low" />);
  if (verification === "secondary" || verification === "unverified")
    badges.push(<VerificationBadge key="verification" verification={verification} />);
  if (unmapped)
    badges.push(
      <Badge key="unmapped" tone="warn" testId="not-mapped-badge">
        Not mapped
      </Badge>,
    );
  if (abs_top_risk) badges.push(<TopRiskBadge key="top" />);
  if (badges.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap gap-1.5" data-testid="exception-badges">
      {badges}
    </span>
  );
}

/** Plain-text verification wording for expanded detail (spec section 5). */
export const VERIFICATION_TEXT: Record<Verification, string> = {
  primary: "Verified against the primary source",
  secondary: "Verified against a secondary source only",
  unverified: "Not verified",
};

const REVIEW_TEXT: Record<ReviewStatus, string> = { agreed: "agreed", unreviewed: "none yet", disputed: "disputed" };

/**
 * MappingFacts: the labels of a mapping or link as plain text for the expanded detail, never badges:
 * "Type: narrower", "Confidence: medium", "Origin: analyst", "Review: agreed", and optionally the
 * verification sentence. A disputed review keeps its warning symbol.
 *
 * Accessibility: a list of short "Label: value" items, read in order.
 */
export function MappingFacts({
  mapping,
  verification,
}: {
  mapping: { relationship?: Relationship; confidence?: Confidence; review_status: ReviewStatus; mapping_origin: MappingOrigin };
  verification?: Verification;
}) {
  const facts: { key: string; text: ReactNode }[] = [];
  if (mapping.relationship) facts.push({ key: "type", text: `Type: ${mapping.relationship}` });
  if (mapping.confidence) facts.push({ key: "confidence", text: `Confidence: ${mapping.confidence}` });
  facts.push({ key: "origin", text: `Origin: ${mapping.mapping_origin}` });
  if (verification) facts.push({ key: "verification", text: VERIFICATION_TEXT[verification] });
  facts.push({
    key: "review",
    text:
      mapping.review_status === "disputed" ? (
        <span className="font-medium text-[var(--tone-bad-fg)]">
          <span aria-hidden="true">{"\u26A0"} </span>Review: disputed
        </span>
      ) : (
        `Review: ${REVIEW_TEXT[mapping.review_status]}`
      ),
  });
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-muted" data-testid="mapping-facts">
      {facts.map((f) => (
        <li key={f.key}>{f.text}</li>
      ))}
    </ul>
  );
}

/** What each coverage level means, in one line each. The one vocabulary of spec section 3. */
export const COVERAGE_MEANING: Record<CoverageLevel, string> = {
  full: "At least one requirement is equivalent to, or broader than, the control.",
  partial: "The strongest mapping is partial or narrower.",
  related: "The framework has only related mappings. They do not count as coverage.",
  none: "No requirement maps to the control.",
};

/**
 * CoverageLegend: the one-line legend of coverage levels (Full, Partial, Related only, and optionally
 * No mapping), with each level's meaning as a tooltip and as screen reader text.
 */
export function CoverageLegend({ includeNone = false }: { includeNone?: boolean }) {
  const levels: CoverageLevel[] = includeNone ? ["full", "partial", "related", "none"] : ["full", "partial", "related"];
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" aria-label="Coverage levels" data-testid="coverage-legend">
      {levels.map((level) => (
        <li key={level} title={COVERAGE_MEANING[level]}>
          <CoverageBadge level={level} />
          <span className="sr-only">: {COVERAGE_MEANING[level]}</span>
        </li>
      ))}
    </ul>
  );
}
