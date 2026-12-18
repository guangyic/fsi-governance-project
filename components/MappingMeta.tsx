import { ConfidenceBadge, OriginBadge, RelationshipBadge, ReviewBadge } from "@/components/Badges";
import type { Confidence, MappingOrigin, Relationship, ReviewStatus } from "@/lib/types";

/** The labels a mapping or link carries, always in the same order. */
export function MappingBadges({
  mapping,
}: {
  mapping: {
    relationship?: Relationship;
    confidence?: Confidence;
    review_status: ReviewStatus;
    mapping_origin: MappingOrigin;
  };
}) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <OriginBadge origin={mapping.mapping_origin} />
      {mapping.relationship ? <RelationshipBadge relationship={mapping.relationship} /> : null}
      {mapping.confidence ? <ConfidenceBadge confidence={mapping.confidence} /> : null}
      <ReviewBadge status={mapping.review_status} />
    </span>
  );
}
