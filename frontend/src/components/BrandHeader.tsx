import { cn } from "@/lib/utils";

interface BrandHeaderProps {
  compact?: boolean;
  collapsed?: boolean;
  className?: string;
}

export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dims =
    size === "sm"
      ? "h-9 w-9 rounded-[12px] text-xs"
      : size === "lg"
        ? "h-12 w-12 rounded-[16px] text-base"
        : "h-10 w-10 rounded-[14px] text-sm";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center border-2 border-primary-bottom bg-primary font-heading font-extrabold tracking-tight text-white shadow-[0_2px_0_var(--primary-bottom)]",
        dims,
      )}
    >
      TC
    </div>
  );
}

export function BrandHeader({
  compact = false,
  collapsed = false,
  className,
}: BrandHeaderProps) {
  if (collapsed) {
    return (
      <div className={cn("flex items-center justify-center", className)}>
        <BrandMark size="sm" />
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
      <BrandMark size={compact ? "sm" : "md"} />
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
