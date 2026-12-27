import { formatDomainLabel } from "@/lib/domains";
import { isCore, type ClubRole } from "@/lib/roles";

interface TeamBadgeProps {
  role?: ClubRole | string | null;
  domain: string | null | undefined;
  emptyLabel?: string;
  className?: string;
}

export function TeamBadge({
  role,
  domain,
  emptyLabel = "No team",
  className = "",
}: TeamBadgeProps) {
  const core = isCore(role as ClubRole | null | undefined);

  if (core) {
    return (
      <span
        className={`inline-flex shrink-0 items-center rounded-full border border-gold/60 bg-gold/15 px-2.5 py-0.5 text-xs font-medium text-gold ${className}`}
      >
        Core Team
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border border-teal/60 bg-teal/20 px-2.5 py-0.5 text-xs font-medium text-stone-text ${className}`}
    >
      {formatDomainLabel(domain, emptyLabel)}
    </span>
  );
}
