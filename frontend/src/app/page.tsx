"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CheckSquare,
  ClipboardCheck,
  Flame,
  QrCode,
  Star,
  Trophy,
  Upload,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BrandLogo } from "@/components/BrandLogo";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DomainBadge,
  EmptyState,
  Podium,
  ProgressBar,
  Skeleton,
  StatTile,
  TierBadge,
} from "@/components/ui";
import { computeAttendanceStreak, getStarTier } from "@/lib/gamification";
import {
  getSupabaseClient,
  type LeaderboardEntry,
  type MemberTaskAssignmentRow,
  type TaskStatus,
  type UploadItem,
} from "@/lib/supabase";
import { formatDeadline, isTaskOverdue, unwrapTaskEmbed } from "@/lib/tasks";
import { formatUploadDate } from "@/lib/uploads";
import { useViewer } from "@/lib/use-auth-session";

interface ManagerAttention {
  pendingApprovals: number;
  openSessions: number;
  submittedTasks: number;
}

interface DashboardData {
  stars: number;
  rank: number | null;
  totalActive: number;
  attendedSessions: number;
  totalSessions: number;
  streak: number;
  pendingTasks: MemberTaskAssignmentRow[];
  recentUploads: UploadItem[];
  topLeaderboard: LeaderboardEntry[];
  attention: ManagerAttention | null;
  nowMs: number;
}

export default function HomeDashboardPage() {
  const viewer = useViewer();
  const {
    configured,
    userId,
    fullName,
    domain: viewerDomain,
    isCore,
    isManager,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [data, setData] = useState<DashboardData | null>(null);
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

    async function loadDashboard() {
      try {
        let sessionsQuery = supabase
          .from("sessions")
          .select("id, starts_at, domain")
          .order("starts_at", { ascending: false });

        if (viewerDomain) {
          sessionsQuery = sessionsQuery.or(
            `domain.is.null,domain.eq."${viewerDomain.replace(/"/g, '\\"')}"`,
          );
        } else {
          sessionsQuery = sessionsQuery.is("domain", null);
        }

        const [
          leaderboardRes,
          sessionsRes,
          attendanceRes,
          assignmentsRes,
          uploadsRes,
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select("id, member_code, full_name, domain, role, stars")
            .eq("status", "active")
            .order("stars", { ascending: false })
            .order("full_name", { ascending: true }),
          sessionsQuery,
          supabase
            .from("attendance")
            .select("session_id, sessions(domain)")
            .eq("member_id", userId),
          supabase
            .from("task_assignments")
            .select(
              "id, task_id, member_id, status, submission_url, submission_note, submitted_at, tasks(id, title, description, domain, deadline, week_start, created_by, created_at)",
            )
            .eq("member_id", userId)
            .eq("status", "pending"),
          supabase
            .from("uploads")
            .select(
              "id, kind, title, description, domain, file_path, link_url, stars_awarded, created_at",
            )
            .eq("member_id", userId)
            .order("created_at", { ascending: false })
            .limit(3),
        ]);

        if (!active) return;

        if (leaderboardRes.error) throw leaderboardRes.error;
        if (sessionsRes.error) throw sessionsRes.error;
        if (attendanceRes.error) throw attendanceRes.error;
        if (assignmentsRes.error) throw assignmentsRes.error;
        if (uploadsRes.error) throw uploadsRes.error;

        const nowMs = Date.now();
        const allActive = (leaderboardRes.data ?? []) as LeaderboardEntry[];
        const rankIndex = allActive.findIndex((entry) => entry.id === userId);
        const me = rankIndex >= 0 ? allActive[rankIndex] : null;

        const eligibleSessions = (sessionsRes.data ?? []) as {
          id: string;
          starts_at: string;
          domain: string | null;
        }[];

        const attendedIds = new Set<string>();
        for (const row of attendanceRes.data ?? []) {
          const sess = (row as { sessions?: unknown }).sessions;
          const unwrapped = Array.isArray(sess) ? sess[0] : sess;
          const domain =
            unwrapped && typeof unwrapped === "object"
              ? ((unwrapped as { domain?: string | null }).domain ?? null)
              : null;
          if (!domain || (viewerDomain && domain === viewerDomain)) {
            attendedIds.add(row.session_id as string);
          }
        }

        // Streak counts consecutive started sessions attended, newest backwards.
        const startedIds = eligibleSessions
          .filter((s) => new Date(s.starts_at).getTime() <= nowMs)
          .map((s) => s.id);
        const streak = computeAttendanceStreak(startedIds, attendedIds);

        const pendingTasks: MemberTaskAssignmentRow[] = (
          assignmentsRes.data ?? []
        )
          .map((row) => ({
            id: row.id as string,
            task_id: row.task_id as string,
            member_id: row.member_id as string,
            status: row.status as TaskStatus,
            submission_url: (row.submission_url as string | null) ?? null,
            submission_note: (row.submission_note as string | null) ?? null,
            submitted_at: (row.submitted_at as string | null) ?? null,
            task: unwrapTaskEmbed((row as { tasks?: unknown }).tasks),
          }))
          .sort((a, b) => {
            const da = a.task?.deadline
              ? new Date(a.task.deadline).getTime()
              : Number.MAX_SAFE_INTEGER;
            const db = b.task?.deadline
              ? new Date(b.task.deadline).getTime()
              : Number.MAX_SAFE_INTEGER;
            return da - db;
          });

        let attention: ManagerAttention | null = null;

        if (isManager) {
          let pendingQuery = supabase
            .from("profiles")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending");

          let openSessionsQuery = supabase
            .from("sessions")
            .select("id", { count: "exact", head: true })
            .eq("is_open", true);

          const submittedQuery = supabase
            .from("task_assignments")
            .select("id, tasks(domain)")
            .eq("status", "submitted");

          if (!isCore && viewerDomain) {
            pendingQuery = pendingQuery.eq("domain", viewerDomain);
            openSessionsQuery = openSessionsQuery.eq("domain", viewerDomain);
          }

          const [pendingRes, openRes, subRes] = await Promise.all([
            pendingQuery,
            openSessionsQuery,
            submittedQuery,
          ]);

          if (!active) return;

          const submittedCount = (subRes.data ?? []).filter((row) => {
            if (isCore) return true;
            const t = (row as { tasks?: unknown }).tasks;
            const unwrapped = Array.isArray(t) ? t[0] : t;
            const taskDomain =
              unwrapped && typeof unwrapped === "object"
                ? ((unwrapped as { domain?: string | null }).domain ?? null)
                : null;
            return Boolean(viewerDomain) && taskDomain === viewerDomain;
          }).length;

          attention = {
            pendingApprovals:
              !isCore && !viewerDomain ? 0 : (pendingRes.count ?? 0),
            openSessions: !isCore && !viewerDomain ? 0 : (openRes.count ?? 0),
            submittedTasks: submittedCount,
          };
        }

        setData({
          stars: me?.stars ?? 0,
          rank: rankIndex >= 0 ? rankIndex + 1 : null,
          totalActive: allActive.length,
          attendedSessions: attendedIds.size,
          totalSessions: eligibleSessions.length,
          streak,
          pendingTasks,
          recentUploads: (uploadsRes.data ?? []) as UploadItem[],
          topLeaderboard: allActive.slice(0, 5),
          attention,
          nowMs,
        });
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Could not load your dashboard.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [
    configured,
    userId,
    viewerStatus,
    viewerDomain,
    isManager,
    isCore,
    reloadToken,
  ]);

  const firstName = fullName?.trim().split(/\s+/)[0] || "Friend";
  const isLoading =
    configured &&
    (authLoading || (Boolean(userId) && viewerStatus === "active" && loading));

  const attendancePct =
    data && data.totalSessions > 0
      ? Math.round((data.attendedSessions / data.totalSessions) * 100)
      : 0;

  const overdueCount = data
    ? data.pendingTasks.filter((t) =>
        isTaskOverdue(t.task?.deadline ?? null, t.status, data.nowMs),
      ).length
    : 0;

  const tier = getStarTier(data?.stars ?? 0);

  return (
    <AppShell viewer={viewer} disableLogout={authLoading}>
      {isLoading && (
        <div className="space-y-5" aria-label="Loading dashboard">
          <Skeleton className="h-52 rounded-[22px]" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[132px] rounded-[20px]" />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-[20px]" />
            <Skeleton className="h-72 rounded-[20px]" />
          </div>
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <Card accentColor="var(--danger)">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <div className="flex items-center gap-2 text-danger-text">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h2 className="font-heading text-base font-bold text-text-primary">
                Could not load dashboard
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

      {configured && !isLoading && !authError && !error && data && (
        <>
          {/* Hero Greeting Card in deep vermilion (AA 5.01:1 with white) */}
          <section
            aria-label="Greeting"
            className="animate-rise relative overflow-hidden rounded-[22px] border-2 border-primary-bottom border-b-[5px] bg-vermilion-deep p-6 text-white sm:p-7"
          >
            <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="space-y-2.5 max-w-xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <BrandLogo size={52} variant="light" />
                  <div className="flex flex-wrap items-center gap-2">
                    <TierBadge stars={data.stars} />
                    {data.streak > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border-2 border-white/30 bg-white/15 px-2.5 py-0.5 font-heading text-xs font-bold text-white tabular-nums">
                        <Flame className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                        {data.streak} session streak
                      </span>
                    )}
                  </div>
                </div>

                <h1
                  lang="ta"
                  className="font-tamil text-3xl font-bold tracking-tight sm:text-4xl"
                >
                  வணக்கம், {firstName}!
                </h1>
                <p className="text-sm font-medium text-white/90">
                  {tier.nextLabel
                    ? `${tier.starsToNext} more stars to reach ${tier.nextLabel} tier.`
                    : "You reached Platinum — top tier unlocked!"}
                </p>

                <div className="max-w-sm pt-1">
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold text-white/90 tabular-nums">
                    <span>{tier.label}</span>
                    <span>
                      {tier.nextStars
                        ? `${data.stars} / ${tier.nextStars}`
                        : `${data.stars} stars`}
                    </span>
                  </div>
                  <ProgressBar
                    value={tier.progressPercent}
                    label="Progress to next star tier"
                    accentColor="var(--gold)"
                    trackColor="rgba(255,255,255,0.22)"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Button asChild variant="gold" size="md">
                  <Link href="/upload">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Upload work
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="secondary"
                  size="md"
                  className="bg-white text-[#1B1530] border-white border-b-[#DFD5C5] hover:bg-[#FBF7F0]"
                >
                  <Link href="/profile">
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    My QR
                  </Link>
                </Button>
              </div>
            </div>
          </section>

          {/* Four solid colour-block stat tiles */}
          <section
            aria-label="Key stats"
            className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
          >
            <div className="animate-rise" style={{ animationDelay: "40ms" }}>
              <StatTile
                label="Stars"
                value={data.stars}
                icon={Star}
                color="gold"
                footnote={`${tier.label} tier`}
              />
            </div>
            <div className="animate-rise" style={{ animationDelay: "80ms" }}>
              <StatTile
                label="Rank"
                value={data.rank ?? "—"}
                prefix={data.rank ? "#" : ""}
                animateNumber={Boolean(data.rank)}
                icon={Trophy}
                color="violet"
                footnote={`of ${data.totalActive} active`}
              />
            </div>
            <div className="animate-rise" style={{ animationDelay: "120ms" }}>
              <StatTile
                label="Attendance"
                value={attendancePct}
                suffix="%"
                icon={CalendarCheck}
                color="mint"
                footnote={`${data.attendedSessions} of ${data.totalSessions} sessions`}
              />
            </div>
            <div className="animate-rise" style={{ animationDelay: "160ms" }}>
              <StatTile
                label="Tasks due"
                value={data.pendingTasks.length}
                icon={CheckSquare}
                color="blue"
                footnote={
                  overdueCount > 0 ? `${overdueCount} overdue` : "Pending now"
                }
              />
            </div>
          </section>

          {/* Manager: Needs your attention */}
          {isManager && data.attention && (
            <section
              aria-labelledby="attention-heading"
              className="animate-rise"
              style={{ animationDelay: "200ms" }}
            >
              <Card accentColor="var(--orange)">
                <CardHeader className="pb-3">
                  <CardTitle id="attention-heading">
                    Needs your attention
                  </CardTitle>
                  <CardDescription>
                    {isCore
                      ? "Club-wide items ready for review."
                      : `Items ready for review in ${viewerDomain ?? "your team"}.`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-3">
                  <Link
                    href="/members"
                    className="group flex items-center justify-between gap-3 rounded-[16px] border-2 border-border-stone bg-orange-soft p-4 transition hover:-translate-y-0.5"
                  >
                    <div>
                      <p className="font-heading text-xs font-bold text-orange-ink">
                        Pending approvals
                      </p>
                      <p className="mt-1 font-heading text-2xl font-extrabold text-[#1B1530] tabular-nums">
                        {data.attention.pendingApprovals}
                      </p>
                    </div>
                    <Users className="h-5 w-5 text-orange-ink" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/sessions"
                    className="group flex items-center justify-between gap-3 rounded-[16px] border-2 border-border-stone bg-mint-soft p-4 transition hover:-translate-y-0.5"
                  >
                    <div>
                      <p className="font-heading text-xs font-bold text-mint-ink">
                        Open sessions
                      </p>
                      <p className="mt-1 font-heading text-2xl font-extrabold text-[#1B1530] tabular-nums">
                        {data.attention.openSessions}
                      </p>
                    </div>
                    <QrCode className="h-5 w-5 text-mint-ink" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/tasks/manage"
                    className="group flex items-center justify-between gap-3 rounded-[16px] border-2 border-border-stone bg-violet-soft p-4 transition hover:-translate-y-0.5"
                  >
                    <div>
                      <p className="font-heading text-xs font-bold text-violet-ink">
                        Submitted tasks
                      </p>
                      <p className="mt-1 font-heading text-2xl font-extrabold text-[#1B1530] tabular-nums">
                        {data.attention.submittedTasks}
                      </p>
                    </div>
                    <ClipboardCheck
                      className="h-5 w-5 text-violet-ink"
                      aria-hidden="true"
                    />
                  </Link>
                </CardContent>
              </Card>
            </section>
          )}

          {/* Top this week podium + Due soon tasks */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="animate-rise" style={{ animationDelay: "240ms" }}>
              <Card className="h-full">
                <CardHeader className="flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>Top this week</CardTitle>
                    <CardDescription>Our leading star earners</CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/leaderboard">
                      Full board
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {data.topLeaderboard.length === 0 ? (
                    <EmptyState
                      illustration="empty-leaderboard"
                      title="Podium is open"
                      description="Be the first member on the board this week!"
                    />
                  ) : (
                    <Podium
                      entries={data.topLeaderboard.slice(0, 3)}
                      currentUserId={userId}
                    />
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="animate-rise" style={{ animationDelay: "280ms" }}>
              <Card className="h-full">
                <CardHeader className="flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>Due soon</CardTitle>
                    <CardDescription>Your pending weekly tasks</CardDescription>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/tasks">
                      All tasks
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {data.pendingTasks.length === 0 ? (
                    <EmptyState
                      illustration="no-tasks"
                      title="All caught up!"
                      description="You have no pending tasks right now."
                    />
                  ) : (
                    <ul className="divide-y-2 divide-border-stone">
                      {data.pendingTasks.slice(0, 4).map((row) => {
                        const overdue = isTaskOverdue(
                          row.task?.deadline ?? null,
                          row.status,
                          data.nowMs,
                        );
                        return (
                          <li
                            key={row.id}
                            className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-heading text-sm font-bold text-text-primary">
                                {row.task?.title ?? "Untitled task"}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <DomainBadge
                                  domain={row.task?.domain}
                                  emptyLabel="Club-wide"
                                />
                                <span className="text-xs text-text-muted tabular-nums">
                                  {formatDeadline(row.task?.deadline ?? null)}
                                </span>
                              </div>
                            </div>
                            {overdue && <Badge variant="danger">Overdue</Badge>}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Recent uploads */}
          <div className="animate-rise" style={{ animationDelay: "320ms" }}>
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Recent uploads</CardTitle>
                  <CardDescription>
                    Your latest certificates and projects
                  </CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/uploads">
                    View all
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {data.recentUploads.length === 0 ? (
                  <EmptyState
                    illustration="no-uploads"
                    title="No uploads yet"
                    description="Share your first certificate or project to earn stars!"
                    action={
                      <Button asChild variant="primary" size="sm">
                        <Link href="/upload">Upload work</Link>
                      </Button>
                    }
                  />
                ) : (
                  <ul className="divide-y-2 divide-border-stone">
                    {data.recentUploads.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-heading text-sm font-bold text-text-primary">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                            {item.kind === "certificate" ? "Certificate" : "Work"}{" "}
                            · {formatUploadDate(item.created_at)}
                          </p>
                        </div>
                        <Badge
                          variant={item.stars_awarded > 0 ? "gold" : "neutral"}
                          className="tabular-nums"
                        >
                          <Star className="h-3 w-3" aria-hidden="true" />
                          {item.stars_awarded > 0 ? `+${item.stars_awarded}` : "0"}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </AppShell>
  );
}
