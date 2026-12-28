import { Crown, Star } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import type { LeaderboardEntry } from "@/lib/supabase";
import { cn } from "@/lib/utils";

interface PodiumProps {
  entries: LeaderboardEntry[];
  currentUserId?: string | null;
  className?: string;
}

export function Podium({ entries, currentUserId, className }: PodiumProps) {
  if (entries.length === 0) return null;

  const first = entries[0];
  const second = entries[1];
  const third = entries[2];

  // Display order: 2nd | 1st | 3rd
  const slots = [
    second
      ? {
          rank: 2,
          entry: second,
          barHeight: "h-20 sm:h-24",
          barColor: "bg-blue-solid text-white border-[#1D4ED8]",
        }
      : null,
    first
      ? {
          rank: 1,
          entry: first,
          barHeight: "h-28 sm:h-32",
          barColor: "bg-gold text-[#1B1530] border-[#D99B00]",
        }
      : null,
    third
      ? {
          rank: 3,
          entry: third,
          barHeight: "h-16 sm:h-20",
          barColor: "bg-orange text-[#1B1530] border-[#D98000]",
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div
      className={cn(
        "grid items-end gap-2.5 pt-4 sm:gap-4",
        slots.length === 1
          ? "grid-cols-1 max-w-[200px] mx-auto"
          : slots.length === 2
            ? "grid-cols-2 max-w-md mx-auto"
            : "grid-cols-3",
        className,
      )}
      aria-label="Top 3 podium"
    >
      {slots.map(({ rank, entry, barHeight, barColor }) => {
        const isMe = currentUserId === entry.id;
        return (
          <div key={entry.id} className="flex flex-col items-center min-w-0">
            <div className="relative mb-2 flex flex-col items-center">
              {rank === 1 && (
                <Crown
                  className="mb-1 h-5 w-5 text-gold fill-gold"
                  aria-hidden="true"
                />
              )}
              <Avatar
                name={entry.full_name}
                domain={entry.domain}
                role={entry.role}
                size={rank === 1 ? "lg" : "md"}
                className={isMe ? "ring-4 ring-gold/60" : undefined}
              />
            </div>

            <p className="w-full truncate text-center font-heading text-xs font-bold text-text-primary sm:text-sm">
              {entry.full_name}
            </p>
            <p className="mb-2 inline-flex items-center gap-1 font-heading text-xs font-bold text-gold-text tabular-nums">
              <Star className="h-3 w-3 fill-gold text-gold" aria-hidden="true" />
              {entry.stars}
            </p>

            <div
              className={cn(
                "flex w-full items-center justify-center rounded-t-[18px] border-2 border-b-0 font-heading text-2xl font-extrabold tabular-nums sm:text-3xl",
                barHeight,
                barColor,
              )}
            >
              {rank}
            </div>
          </div>
        );
      })}
    </div>
  );
}
