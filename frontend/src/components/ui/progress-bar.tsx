import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  label: string;
  accentColor?: string;
  trackColor?: string;
  className?: string;
}

export function ProgressBar({
  value,
  label,
  accentColor = "var(--mint)",
  trackColor,
  className,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn(
        "h-3 w-full overflow-hidden rounded-full border-2 border-border-stone bg-surface-2",
        className,
      )}
      style={trackColor ? { backgroundColor: trackColor, borderColor: "transparent" } : undefined}
    >
      <div
        className="h-full rounded-full transition-[width] duration-300 ease-out"
        style={{
          width: `${clamped}%`,
          backgroundColor: accentColor,
        }}
      />
    </div>
  );
}
