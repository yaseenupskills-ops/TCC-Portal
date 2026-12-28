import type { HTMLAttributes } from "react";
import { Award } from "lucide-react";
import {
  formatDomainLabel,
  getDomainAccent,
  getDomainInkAccent,
  getDomainSoftAccent,
} from "@/lib/domains";
import { getStarTier, type TierId } from "@/lib/gamification";
import {
  formatRoleLabel,
  getRoleBadgeClasses,
  isCore,
  type ClubRole,
  type MemberStatus,
} from "@/lib/roles";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "neutral"
  | "gold"
  | "gold-outline"
  | "vermilion"
  | "vermilion-outline"
  | "teal"
  | "amber"
  | "danger"
  | "violet"
  | "blue"
  | "pink";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeVariants: Record<BadgeVariant, string> = {
  neutral: "border-2 border-border-stone bg-surface-2 text-text-secondary",
  gold: "border-2 border-gold-deep bg-gold text-gold-fg font-bold",
  "gold-outline": "border-2 border-gold-border bg-gold-soft text-gold-text",
  vermilion: "border-2 border-primary-bottom bg-primary text-primary-fg font-bold",
  "vermilion-outline":
    "border-2 border-primary-border bg-primary-soft text-primary-text",
  teal: "border-2 border-teal-border bg-teal-soft text-teal-text",
  amber: "border-2 border-warning-border bg-warning-soft text-warning-text",
  danger: "border-2 border-danger-border bg-danger-soft text-danger-text",
  violet: "border-2 border-violet/40 bg-violet-soft text-violet-ink",
  blue: "border-2 border-blue/40 bg-blue-soft text-blue-ink",
  pink: "border-2 border-pink/40 bg-pink-soft text-pink-ink",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-heading text-xs font-semibold whitespace-nowrap",
        badgeVariants[variant],
        className,
      )}
      {...props}
    />
  );
}

export function RoleBadge({
  role,
  className,
}: {
  role: ClubRole | string | null | undefined;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 font-heading text-xs whitespace-nowrap",
        getRoleBadgeClasses(role),
        className,
      )}
    >
      {formatRoleLabel(role)}
    </span>
  );
}

export function DomainBadge({
  role,
  domain,
  emptyLabel = "No team",
  className,
}: {
  role?: ClubRole | string | null;
  domain: string | null | undefined;
  emptyLabel?: string;
  className?: string;
}) {
  const core = isCore(role as ClubRole | null | undefined);
  const accent = getDomainAccent(domain, core);
  const softAccent = getDomainSoftAccent(domain, core);
  const ink = getDomainInkAccent(domain, core);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 px-2.5 py-0.5 font-heading text-xs font-semibold whitespace-nowrap",
        className,
      )}
      style={{
        backgroundColor: softAccent,
        borderColor: core ? "var(--gold-border)" : "transparent",
        color: ink,
      }}
    >
      <span
        className="h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: accent }}
        aria-hidden="true"
      />
      {core ? "Core Team" : formatDomainLabel(domain, emptyLabel)}
    </span>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: MemberStatus | string;
  className?: string;
}) {
  const variant: BadgeVariant =
    status === "active"
      ? "teal"
      : status === "pending"
        ? "amber"
        : "danger";
  const label =
    status === "active"
      ? "Active"
      : status === "pending"
        ? "Pending"
        : "Removed";

  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  );
}

const tierStyles: Record<TierId, string> = {
  bronze: "bg-orange-soft text-orange-ink border-2 border-orange/45",
  silver: "bg-surface-2 text-text-primary border-2 border-border-stone-strong",
  gold: "bg-gold text-[#1B1530] border-2 border-gold-deep font-bold",
  platinum: "bg-violet-solid text-white border-2 border-[var(--violet-bottom)] font-bold",
};

export function TierBadge({
  stars,
  className,
}: {
  stars: number;
  className?: string;
}) {
  const tier = getStarTier(stars);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-heading text-xs font-semibold whitespace-nowrap",
        tierStyles[tier.id],
        className,
      )}
    >
      <Award className="h-3.5 w-3.5" aria-hidden="true" />
      {tier.label}
    </span>
  );
}
