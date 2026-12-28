import { DomainBadge } from "@/components/ui/badge";
import type { ClubRole } from "@/lib/roles";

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
  className,
}: TeamBadgeProps) {
  return (
    <DomainBadge
      role={role}
      domain={domain}
      emptyLabel={emptyLabel}
      className={className}
    />
  );
}
