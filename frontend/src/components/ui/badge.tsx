import type { HTMLAttributes } from "react";
import {
  formatDomainLabel,
  getDomainAccent,
  getDomainSoftAccent,
} from "@/lib/domains";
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
  neutral: "border border-border-stone-strong bg-surface-2 text-text-secondary",
  gold: "border border-gold bg-gold text-gold-fg font-semibold",
  "gold-outline": "border border-gold-border bg-transparent text-gold-text",
  vermilion: "border border-primary bg-primary text-primary-fg font-semibold",
  "vermilion-outline":
    "border border-primary-border bg-transparent text-primary-text",
  teal: "border border-teal-border bg-teal-soft text-teal-text",
  amber: "border border-warning-border bg-warning-soft text-warning-text",
  danger: "border border-danger-border bg-danger-soft text-danger-text",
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
  const softAccent = getDomainSoftAccent(domain, core);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-stone px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-text-primary",
        core && "text-gold-text border-gold-border",
        className,
      )}
      style={{
        backgroundColor: softAccent,
        borderColor: core ? "var(--gold-border)" : "var(--border-stone-strong)",
      }}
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
