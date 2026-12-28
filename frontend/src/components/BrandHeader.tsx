import { cn } from "@/lib/utils";

interface BrandHeaderProps {
  compact?: boolean;
  collapsed?: boolean;
  className?: string;
}

/**
 * Etched geometric monogram mark — no glow, no temple/kolam imagery.
 */
export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dims =
    size === "sm"
      ? "h-8 w-8 rounded-lg text-xs"
      : size === "lg"
        ? "h-12 w-12 rounded-xl text-base"
        : "h-10 w-10 rounded-xl text-sm";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center border border-gold/45 bg-surface-2 font-mono font-semibold tracking-tighter text-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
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
          ? "flex items-center gap-3 min-w-0"
          : "flex flex-col items-center text-center gap-3",
        className,
      )}
    >
      <BrandMark size={compact ? "sm" : "md"} />
      <div className={compact ? "min-w-0" : ""}>
        <p
          className={cn(
            "font-semibold tracking-tight text-text-primary truncate",
            compact ? "text-sm leading-tight" : "text-2xl leading-tight",
          )}
        >
          TCC Portal
        </p>
        <p
          lang="ta"
          className={cn(
            "font-tamil text-gold/90 truncate",
            compact ? "text-[11px] leading-snug" : "mt-0.5 text-sm",
          )}
        >
          தமிழ் கணினி மன்றம்
        </p>
      </div>
    </div>
  );
}
