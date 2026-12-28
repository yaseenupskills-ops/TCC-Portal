import { getDomainAccent, getDomainSoftAccent } from "@/lib/domains";
import { isCore, type ClubRole } from "@/lib/roles";
import { cn, getInitials } from "@/lib/utils";

interface AvatarProps {
  name: string | null | undefined;
  domain?: string | null;
  role?: ClubRole | string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
} as const;

export function Avatar({
  name,
  domain,
  role,
  size = "md",
  className,
}: AvatarProps) {
  const core = isCore(role as ClubRole | null | undefined);
  const accent = getDomainAccent(domain, core);
  const softAccent = getDomainSoftAccent(domain, core);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border font-semibold tracking-tight select-none",
        sizeClasses[size],
        className,
      )}
      style={{
        backgroundColor: softAccent,
        borderColor: accent,
        color: core ? "var(--gold-text)" : "var(--text-primary)",
      }}
    >
      {getInitials(name)}
    </div>
  );
}
