export type TierId = "bronze" | "silver" | "gold" | "platinum";

export interface StarTier {
  id: TierId;
  label: string;
  minStars: number;
  maxStars: number | null;
  nextLabel: string | null;
  nextStars: number | null;
  progressPercent: number;
  starsToNext: number;
}

const TIER_STEPS: readonly { id: TierId; label: string; min: number }[] = [
  { id: "bronze", label: "Bronze", min: 0 },
  { id: "silver", label: "Silver", min: 100 },
  { id: "gold", label: "Gold", min: 300 },
  { id: "platinum", label: "Platinum", min: 600 },
];

export function getStarTier(stars: number): StarTier {
  const safeStars = Math.max(0, Math.floor(stars || 0));

  let currentIndex = 0;
  for (let i = 0; i < TIER_STEPS.length; i += 1) {
    if (safeStars >= TIER_STEPS[i].min) {
      currentIndex = i;
    }
  }

  const current = TIER_STEPS[currentIndex];
  const next = TIER_STEPS[currentIndex + 1] ?? null;

  if (!next) {
    return {
      id: current.id,
      label: current.label,
      minStars: current.min,
      maxStars: null,
      nextLabel: null,
      nextStars: null,
      progressPercent: 100,
      starsToNext: 0,
    };
  }

  const span = next.min - current.min;
  const progress = Math.min(
    100,
    Math.max(0, Math.round(((safeStars - current.min) / span) * 100)),
  );

  return {
    id: current.id,
    label: current.label,
    minStars: current.min,
    maxStars: next.min,
    nextLabel: next.label,
    nextStars: next.min,
    progressPercent: progress,
    starsToNext: Math.max(0, next.min - safeStars),
  };
}

/**
 * Counts consecutive eligible sessions attended starting from the most recent
 * started session (ignores future sessions that haven't started yet).
 */
export function computeAttendanceStreak(
  eligibleSessionIdsSortedNewestFirst: string[],
  attendedSessionIds: Set<string>,
): number {
  let streak = 0;
  for (const sessionId of eligibleSessionIdsSortedNewestFirst) {
    if (attendedSessionIds.has(sessionId)) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}
