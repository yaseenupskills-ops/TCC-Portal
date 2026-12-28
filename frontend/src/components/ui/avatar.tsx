import { getDomainAccent, getDomainOnSolidInk } from "@/lib/domains";
import { isCore, type ClubRole } from "@/lib/roles";
import { cn, getInitials } from "@/lib/utils";

interface AvatarProps {
  name: string | null | undefined;
  domain?: string | null;
  role?: ClubRole | string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizeClasses = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
  xl: "h-16 w-16 text-xl",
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
  const fg = getDomainOnSolidInk(domain, core);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border-2 border-[rgba(27,21,48,0.12)] font-heading font-bold tracking-tight select-none",
        sizeClasses[size],
        className,
      )}
      style={{
        backgroundColor: accent,
        color: fg,
      }}
    >
      {getInitials(name)}
    </div>
  );
}
