"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { StarIcon } from "@/components/StarIcon";
import { DOMAINS, formatDomainLabel } from "@/lib/domains";
import { getSupabaseClient, type LeaderboardEntry } from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";
import { formatUploadError } from "@/lib/uploads";

const LEADERBOARD_LIMIT = 50;

function getRankClasses(rank: number): string {
  if (rank === 1) {
    return "border-gold/70 bg-gold/20 text-gold";
  }
  if (rank === 2) {
    return "border-stone-text/40 bg-stone-text/10 text-stone-text";
  }
  if (rank === 3) {
    return "border-vermilion/70 bg-vermilion/25 text-gold";
  }
  return "border-stone-border bg-stone-bg text-stone-muted";
}

export default function LeaderboardPage() {
  const viewer = useViewer();
  const { configured, userId, loading: authLoading, error: authError } = viewer;

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!configured || !userId || viewer.status !== "active") return;

    let active = true;
    const supabase = getSupabaseClient();

    supabase
      .from("profiles")
      .select("id, member_code, full_name, domain, stars")
      .eq("status", "active")
      .order("stars", { ascending: false })
      .order("full_name", { ascending: true })
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) {
          setError(formatUploadError(queryError));
        } else {
          setEntries((data ?? []) as LeaderboardEntry[]);
          setError(null);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [configured, userId, viewer.status, reloadToken]);

  const filteredEntries = useMemo(() => {
    const list =
      selectedDomain === "all"
        ? entries
        : entries.filter((entry) => entry.domain === selectedDomain);
    return list.slice(0, LEADERBOARD_LIMIT);
  }, [entries, selectedDomain]);

  const isLoading =
    configured &&
    (authLoading || (Boolean(userId) && viewer.status === "active" && loading));
  const currentUserRank =
    filteredEntries.findIndex((entry) => entry.id === userId) + 1;

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
            Leaderboard
          </h1>
          <p className="mt-0.5 text-sm text-stone-muted">
            {selectedDomain === "all"
              ? `Top ${LEADERBOARD_LIMIT} active TCC members ranked by stars.`
              : `Top ${LEADERBOARD_LIMIT} active members in ${selectedDomain}.`}
          </p>
        </div>

        {currentUserRank > 0 && !isLoading && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-gold/40 bg-vermilion/20 px-3 py-1.5 text-xs font-medium text-gold">
            <span>Your rank</span>
            <span className="font-mono text-sm font-semibold text-stone-text">
              #{currentUserRank}
            </span>
          </div>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Filter leaderboard by domain"
        className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {(["all", ...DOMAINS] as const).map((domain) => {
          const active = selectedDomain === domain;
          return (
            <button
              key={domain}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedDomain(domain)}
              className={`min-h-9 shrink-0 rounded-full border px-3.5 text-xs font-medium whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 ${
                active
                  ? "border-gold/60 bg-vermilion/25 text-gold"
                  : "border-stone-border bg-stone-surface text-stone-muted hover:text-stone-text"
              }`}
            >
              {domain === "all" ? "All teams" : domain}
            </button>
          );
        })}
      </div>

      {isLoading && (
        <div className="space-y-2.5" aria-label="Loading leaderboard">
          {[0, 1, 2, 3, 4].map((index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-xl border border-stone-border bg-stone-surface"
            />
          ))}
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <div
          role="alert"
          className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
        >
          <p className="font-semibold text-gold">Could not load leaderboard</p>
          <p className="mt-1 leading-relaxed text-stone-text/90">
            {authError ?? error}
          </p>
          {userId && (
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-sm font-medium text-stone-text transition hover:bg-vermilion-hover"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {configured && !isLoading && !authError && !error && userId && (
        <>
          {filteredEntries.length === 0 ? (
            <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
              <h2 className="text-lg font-semibold text-stone-text">
                No active members found
              </h2>
              <p className="mt-1.5 text-sm text-stone-muted">
                {selectedDomain === "all"
                  ? "Once members are approved, rankings will appear here."
                  : `No active members are currently in ${selectedDomain}.`}
              </p>
            </section>
          ) : (
            <section
              aria-label="Member rankings"
              className="overflow-hidden rounded-2xl border border-stone-border bg-stone-surface shadow-lg shadow-black/25"
            >
              <div className="hidden grid-cols-[3.5rem_1fr_9.5rem_5rem] items-center gap-3 border-b border-stone-border bg-stone-bg/60 px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-stone-muted sm:grid">
                <span>Rank</span>
                <span>Member</span>
                <span>Team</span>
                <span className="text-right">Stars</span>
              </div>

              <ol className="divide-y divide-stone-border/70">
                {filteredEntries.map((entry, index) => {
                  const rank = index + 1;
                  const isCurrentUser = entry.id === userId;

                  return (
                    <li
                      key={entry.id}
                      aria-current={isCurrentUser ? "true" : undefined}
                      className={`grid grid-cols-[2.75rem_1fr_auto] items-center gap-3 px-3.5 py-3.5 transition sm:grid-cols-[3.5rem_1fr_9.5rem_5rem] sm:px-4 ${
                        isCurrentUser
                          ? "bg-vermilion/20 ring-1 ring-inset ring-gold/40"
                          : "hover:bg-stone-surface-elevated/60"
                      }`}
                    >
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-mono text-xs font-semibold tabular-nums sm:h-9 sm:w-9 sm:text-sm ${getRankClasses(
                          rank,
                        )}`}
                      >
                        {rank}
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="truncate font-semibold text-stone-text">
                            {entry.full_name}
                          </span>
                          {isCurrentUser && (
                            <span className="inline-flex items-center rounded-full border border-gold/60 bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold">
                              You
                            </span>
                          )}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-gold/90">
                            {entry.member_code}
                          </span>
                          {entry.domain && (
                            <span className="inline-flex items-center rounded-full border border-teal/50 bg-teal/20 px-2 py-0.5 text-[11px] font-medium text-stone-text sm:hidden">
                              {formatDomainLabel(entry.domain, "No team")}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="hidden sm:block">
                        <span className="inline-flex items-center rounded-full border border-teal/60 bg-teal/20 px-2.5 py-0.5 text-xs font-medium text-stone-text">
                          {formatDomainLabel(entry.domain, "No team")}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 text-right font-semibold tabular-nums text-stone-text">
                        <StarIcon className="h-4 w-4 shrink-0 text-gold" />
                        <span>{entry.stars}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
        </>
      )}
    </AppShell>
  );
}
