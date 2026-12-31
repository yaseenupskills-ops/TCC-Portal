import { BrandLogo } from "@/components/BrandLogo";
import { cn } from "@/lib/utils";

interface BrandHeaderProps {
  compact?: boolean;
  collapsed?: boolean;
  priority?: boolean;
  className?: string;
}

export function BrandMark({
  size = "md",
  variant = "auto",
  priority = false,
  className,
}: {
  size?: "sm" | "md" | "lg";
  variant?: "auto" | "light" | "dark";
  priority?: boolean;
  className?: string;
}) {
  const px = size === "sm" ? 36 : size === "lg" ? 48 : 40;
  return (
    <BrandLogo
      size={px}
      variant={variant}
      priority={priority}
      className={className}
    />
  );
}

export function BrandHeader({
  compact = false,
  collapsed = false,
  priority = false,
  className,
}: BrandHeaderProps) {
  if (collapsed) {
    return (
      <div className={cn("flex items-center justify-center", className)}>
        <BrandMark size="sm" priority={priority} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        compact
          ? "flex items-center gap-2.5 min-w-0"
          : "flex flex-col items-center text-center gap-3",
        className,
      )}
    >
      <BrandMark size={compact ? "sm" : "md"} priority={priority} />
      <div className={compact ? "min-w-0" : ""}>
        <p
          className={cn(
            "font-heading font-extrabold tracking-tight text-text-primary truncate",
            compact ? "text-sm leading-tight" : "text-2xl leading-tight",
          )}
        >
          TCC Portal
        </p>
        <p
          lang="ta"
          className={cn(
            "font-tamil font-semibold text-primary-text truncate",
            compact ? "text-[11px] leading-snug" : "mt-0.5 text-sm",
          )}
        >
          தமிழ் கணினி மன்றம்
        </p>
      </div>
    </div>
  );
}
