import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  accent?: "gold" | "teal" | "vermilion" | "neutral";
  footnote?: string;
  className?: string;
}

const iconStyles = {
  gold: "border-gold-border bg-gold-soft text-gold-text",
  teal: "border-teal-border bg-teal-soft text-teal-text",
  vermilion: "border-primary-border bg-primary-soft text-primary-text",
  neutral: "border-border-stone-strong bg-surface-2 text-text-secondary",
} as const;

export function StatCard({
  label,
  value,
  icon: Icon,
  accent = "neutral",
  footnote,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border-stone bg-surface-1 p-4 shadow-[var(--shadow-stone-md)] transition-colors duration-200 hover:border-border-stone-strong sm:p-5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
          {label}
        </p>
        <span
          className={cn(
            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
            iconStyles[accent],
          )}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 font-sans text-2xl font-semibold tracking-tight text-text-primary tabular-nums sm:text-[28px]">
        {value}
      </p>
      {footnote && (
        <p className="mt-1 text-xs text-text-secondary tabular-nums">
          {footnote}
        </p>
      )}
    </div>
  );
}
