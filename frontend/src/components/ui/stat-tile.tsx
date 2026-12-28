import type { LucideIcon } from "lucide-react";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/utils";

export type StatTileColor =
  | "gold"
  | "violet"
  | "mint"
  | "blue"
  | "pink"
  | "orange"
  | "vermilion";

interface StatTileProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  color: StatTileColor;
  footnote?: string;
  animateNumber?: boolean;
  suffix?: string;
  prefix?: string;
  className?: string;
}

const colorClasses: Record<
  StatTileColor,
  { bg: string; fg: string; chip: string; border: string }
> = {
  gold: {
    bg: "bg-gold",
    fg: "text-[#1B1530]",
    chip: "bg-[#1B1530]/12 text-[#1B1530]",
    border: "border-[#E0A91E]",
  },
  violet: {
    bg: "bg-violet-solid",
    fg: "text-white",
    chip: "bg-white/18 text-white",
    border: "border-[#4A2CD1]",
  },
  mint: {
    bg: "bg-mint",
    fg: "text-[#1B1530]",
    chip: "bg-[#1B1530]/12 text-[#1B1530]",
    border: "border-[#18AE85]",
  },
  blue: {
    bg: "bg-blue-solid",
    fg: "text-white",
    chip: "bg-white/18 text-white",
    border: "border-[#1D4ED8]",
  },
  pink: {
    bg: "bg-pink",
    fg: "text-[#1B1530]",
    chip: "bg-[#1B1530]/12 text-[#1B1530]",
    border: "border-[#D93D6B]",
  },
  orange: {
    bg: "bg-orange",
    fg: "text-[#1B1530]",
    chip: "bg-[#1B1530]/12 text-[#1B1530]",
    border: "border-[#D98000]",
  },
  vermilion: {
    bg: "bg-vermilion-deep",
    fg: "text-white",
    chip: "bg-white/18 text-white",
    border: "border-[#962911]",
  },
};

export function StatTile({
  label,
  value,
  icon: Icon,
  color,
  footnote,
  animateNumber = true,
  prefix = "",
  suffix = "",
  className,
}: StatTileProps) {
  const palette = colorClasses[color];

  return (
    <div
      className={cn(
        "rounded-[20px] border-2 border-b-[4px] p-4 transition-transform duration-200 hover:-translate-y-0.5 sm:p-5",
        palette.bg,
        palette.fg,
        palette.border,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-heading text-xs font-bold uppercase tracking-wider opacity-90">
          {label}
        </p>
        <span
          className={cn(
            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            palette.chip,
          )}
          aria-hidden="true"
        >
          <Icon className="h-4.5 w-4.5" />
        </span>
      </div>
      <p className="mt-2 font-heading text-3xl font-extrabold tracking-tight tabular-nums sm:text-[34px]">
        {animateNumber && typeof value === "number" ? (
          <CountUp value={value} prefix={prefix} suffix={suffix} />
        ) : (
          `${prefix}${value}${suffix}`
        )}
      </p>
      {footnote && (
        <p className="mt-1 text-xs font-medium opacity-85 tabular-nums">
          {footnote}
        </p>
      )}
    </div>
  );
}
