"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Star } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  DomainBadge,
  EmptyState,
  PageHeader,
  Podium,
  Skeleton,
  TierBadge,
} from "@/components/ui";
import { DOMAINS, getDomainSlug } from "@/lib/domains";
import { isCore } from "@/lib/roles";
import { getSupabaseClient, type LeaderboardEntry } from "@/lib/supabase";
import { formatUploadError } from "@/lib/uploads";
import { useViewer } from "@/lib/use-auth-session";
import { cn } from "@/lib/utils";

const LEADERBOARD_LIMIT = 50;

export default function LeaderboardPage() {
  const viewer = useViewer();
  const {
    configured,
    userId,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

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
    if (!configured || !userId || viewerStatus !== "active") return;

    let active = true;
    const supabase = getSupabaseClient();

    supabase
      .from("profiles")
      .select("id, member_code, full_name, domain, role, stars")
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
  }, [configured, userId, viewerStatus, reloadToken]);

  const filteredEntries = useMemo(() => {
    const list =
      selectedDomain === "all"
        ? entries
        : entries.filter(
            (entry) => !isCore(entry.role) && entry.domain === selectedDomain,
          );
    return list.slice(0, LEADERBOARD_LIMIT);
  }, [entries, selectedDomain]);

  const isLoading =
    configured &&
    (authLoading || (Boolean(userId) && viewerStatus === "active" && loading));
  const currentUserRank =
    filteredEntries.findIndex((entry) => entry.id === userId) + 1;

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      <PageHeader
        italicAccent="Rankings"
        title="Leaderboard"
        subtitle={
          selectedDomain === "all"
            ? `Top ${LEADERBOARD_LIMIT} active TCC members ranked by stars.`
            : `Top ${LEADERBOARD_LIMIT} active members in ${selectedDomain}.`
        }
        actions={
          currentUserRank > 0 && !isLoading ? (
            <Badge variant="gold" className="px-3.5 py-1.5 text-sm tabular-nums">
              Your rank: #{currentUserRank}
            </Badge>
          ) : undefined
        }
      />

      {/* Pill domain filter tabs */}
      <div
        role="tablist"
        aria-label="Filter leaderboard by domain"
        className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1"
      >
        {(["all", ...DOMAINS] as const).map((domain) => {
          const active = selectedDomain === domain;
          return (
            <button
              key={domain === "all" ? "all" : getDomainSlug(domain)}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedDomain(domain)}
              className={cn(
                "min-h-10 shrink-0 rounded-full border-2 px-4 font-heading text-xs font-bold whitespace-nowrap transition-all duration-150 active:translate-y-[1px]",
                active
                  ? "border-primary-bottom bg-primary text-white shadow-[0_2px_0_var(--primary-bottom)]"
                  : "border-border-stone bg-surface-1 text-text-secondary hover:border-border-stone-strong hover:text-text-primary",
              )}
            >
              {domain === "all" ? "All teams" : domain}
            </button>
          );
        })}
      </div>

      {isLoading && (
        <div className="space-y-4" aria-label="Loading leaderboard">
          <Skeleton className="h-56 rounded-[20px]" />
          <Skeleton className="h-72 rounded-[20px]" />
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <Card accentColor="var(--danger)">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <div className="flex items-center gap-2 text-danger-text">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h2 className="font-heading text-base font-bold text-text-primary">
                Could not load leaderboard
              </h2>
            </div>
            <p className="text-sm text-text-secondary">{authError ?? error}</p>
            {userId && (
              <Button onClick={handleRetry} variant="secondary" size="sm">
                Try again
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {configured && !isLoading && !authError && !error && userId && (
        <>
          {filteredEntries.length === 0 ? (
            <EmptyState
              illustration="empty-leaderboard"
              title="No active members here yet"
              description={
                selectedDomain === "all"
                  ? "Once members are approved and upload work, they will climb the podium."
                  : `No active members are currently in ${selectedDomain}.`
              }
            />
          ) : (
            <div className="space-y-5">
              {/* Top 3 podium */}
              <Card className="px-4 pt-6 pb-0 sm:px-8">
                <Podium
                  entries={filteredEntries.slice(0, 3)}
                  currentUserId={userId}
                />
              </Card>

              {/* Full ranked list */}
              <Card>
                <ol
                  className="divide-y-2 divide-border-stone"
                  aria-label="Member rankings"
                >
                  {filteredEntries.map((entry, index) => {
                    const rank = index + 1;
                    const isMe = entry.id === userId;

                    return (
                      <li
                        key={entry.id}
                        aria-current={isMe ? "true" : undefined}
                        className={cn(
                          "flex flex-wrap items-center gap-3 px-4 py-3.5 transition-colors sm:px-5",
                          isMe
                            ? "bg-gold-soft"
                            : "hover:bg-surface-2/60",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 font-heading text-sm font-extrabold tabular-nums",
                            rank === 1
                              ? "border-gold-deep bg-gold text-[#1B1530]"
                              : rank === 2
                                ? "border-blue/40 bg-blue-soft text-blue-ink"
                                : rank === 3
                                  ? "border-orange/40 bg-orange-soft text-orange-ink"
                                  : "border-border-stone bg-surface-2 text-text-secondary",
                          )}
                        >
                          {rank}
                        </span>

                        <Avatar
                          name={entry.full_name}
                          domain={entry.domain}
                          role={entry.role}
                          size="sm"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-heading text-sm font-bold text-text-primary">
                              {entry.full_name}
                            </span>
                            {isMe && (
                              <Badge variant="gold" className="px-2 py-0 text-[10px]">
                                You
                              </Badge>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs text-text-muted">
                              {entry.member_code}
                            </span>
                            <DomainBadge
                              role={entry.role}
                              domain={entry.domain}
                              className="px-2 py-0 text-[10px]"
                            />
                            <TierBadge
                              stars={entry.stars}
                              className="hidden px-2 py-0 text-[10px] sm:inline-flex"
                            />
                          </div>
                        </div>

                        <div className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-gold-border bg-gold-soft px-3 py-1 font-heading text-sm font-extrabold text-gold-text tabular-nums">
                          <Star
                            className="h-3.5 w-3.5 fill-gold text-gold"
                            aria-hidden="true"
                          />
                          <span>{entry.stars}</span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </Card>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
