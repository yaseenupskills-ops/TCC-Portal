import type { HTMLAttributes } from "react";
import { formatDomainLabel, getDomainAccent } from "@/lib/domains";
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
  | "danger";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeVariants: Record<BadgeVariant, string> = {
  neutral:
    "border border-[rgba(255,255,255,0.12)] bg-surface-2 text-text-secondary",
  gold: "border border-gold bg-gold text-[#14110d] font-semibold",
  "gold-outline": "border border-gold/60 bg-transparent text-gold",
  vermilion:
    "border border-vermilion bg-vermilion text-text-primary font-semibold",
  "vermilion-outline":
    "border border-vermilion/80 bg-transparent text-[#e2856e]",
  teal: "border border-teal/70 bg-teal/20 text-teal-text",
  amber: "border border-amber/60 bg-amber/15 text-amber",
  danger: "border border-danger/70 bg-danger/20 text-[#ef8d82]",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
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
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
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

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        core
          ? "border-gold/55 bg-gold/10 text-gold"
          : "border-[rgba(255,255,255,0.1)] bg-surface-2 text-text-primary",
        className,
      )}
    >
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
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
