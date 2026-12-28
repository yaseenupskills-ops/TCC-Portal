import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  label: string;
  accentColor?: string;
  className?: string;
}

export function ProgressBar({
  value,
  label,
  accentColor = "var(--teal)",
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
        "h-2 w-full overflow-hidden rounded-full bg-surface-2 border border-border-stone",
        className,
      )}
    >
      <div
        className="h-full rounded-full transition-all duration-200"
        style={{
          width: `${clamped}%`,
          backgroundColor: accentColor,
        }}
      />
    </div>
  );
}
