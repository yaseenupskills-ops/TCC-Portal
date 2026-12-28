"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CheckSquare,
  ClipboardCheck,
  FolderOpen,
  QrCode,
  Star,
  Trophy,
  Upload,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DomainBadge,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCard,
} from "@/components/ui";
import { formatDomainLabel } from "@/lib/domains";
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
        let sessionsCountQuery = supabase
          .from("sessions")
          .select("id", { count: "exact", head: true });
        if (viewerDomain) {
          sessionsCountQuery = sessionsCountQuery.or(
            `domain.is.null,domain.eq."${viewerDomain.replace(/"/g, '\\"')}"`,
          );
        } else {
          sessionsCountQuery = sessionsCountQuery.is("domain", null);
        }

        const [
          leaderboardRes,
          sessionsCountRes,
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
          sessionsCountQuery,
          supabase
            .from("attendance")
            .select("id, sessions(domain)")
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
        if (sessionsCountRes.error) throw sessionsCountRes.error;
        if (attendanceRes.error) throw attendanceRes.error;
        if (assignmentsRes.error) throw assignmentsRes.error;
        if (uploadsRes.error) throw uploadsRes.error;

        const allActive = (leaderboardRes.data ?? []) as LeaderboardEntry[];
        const rankIndex = allActive.findIndex((entry) => entry.id === userId);
        const me = rankIndex >= 0 ? allActive[rankIndex] : null;

        const eligibleAttended = (attendanceRes.data ?? []).filter((row) => {
          const sess = (row as { sessions?: unknown }).sessions;
          const unwrapped = Array.isArray(sess) ? sess[0] : sess;
          const domain =
            unwrapped && typeof unwrapped === "object"
              ? ((unwrapped as { domain?: string | null }).domain ?? null)
              : null;
          if (!domain) return true;
          return Boolean(viewerDomain) && domain === viewerDomain;
        }).length;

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
          attendedSessions: eligibleAttended,
          totalSessions: sessionsCountRes.count ?? 0,
          pendingTasks,
          recentUploads: (uploadsRes.data ?? []) as UploadItem[],
          topLeaderboard: allActive.slice(0, 5),
          attention,
          nowMs: Date.now(),
        });
        setError(null);
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Could not load your dashboard.";
        setError(msg);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [configured, userId, viewerStatus, viewerDomain, isManager, isCore, reloadToken]);

  const firstName = fullName?.trim().split(/\s+/)[0] || "there";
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

  return (
    <AppShell viewer={viewer} disableLogout={authLoading}>
      <PageHeader
        italicAccent="Tamil Computing Club"
        title={`Welcome back, ${firstName}`}
        subtitle={
          viewerDomain
            ? `${viewerDomain} · Your club overview at a glance.`
            : isCore
              ? "Core Team · Your club overview at a glance."
              : "Your club overview at a glance."
        }
        actions={
          <Button asChild variant="primary" size="sm">
            <Link href="/upload">
              <Upload className="h-4 w-4" aria-hidden="true" />
              New upload
            </Link>
          </Button>
        }
      />

      {isLoading && (
        <div className="space-y-6" aria-label="Loading dashboard">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[118px] rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <Card accentColor="var(--danger)">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <div className="flex items-center gap-2 text-danger-text">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-base font-semibold text-text-primary">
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
          {/* Stat cards */}
          <section
            aria-label="Key stats"
            className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
          >
            <StatCard
              label="Stars"
              value={data.stars}
              icon={Star}
              accent="gold"
              footnote="Earned from uploads"
            />
            <StatCard
              label="Rank"
              value={data.rank ? `#${data.rank}` : "—"}
              icon={Trophy}
              accent="gold"
              footnote={
                data.totalActive > 0
                  ? `of ${data.totalActive} active`
                  : "Active leaderboard"
              }
            />
            <StatCard
              label="Attendance"
              value={`${attendancePct}%`}
              icon={CalendarCheck}
              accent="teal"
              footnote={`${data.attendedSessions} of ${data.totalSessions} sessions`}
            />
            <StatCard
              label="Tasks due"
              value={data.pendingTasks.length}
              icon={CheckSquare}
              accent={overdueCount > 0 ? "vermilion" : "neutral"}
              footnote={
                overdueCount > 0
                  ? `${overdueCount} overdue`
                  : "Pending assignments"
              }
            />
          </section>

          {/* Manager: Needs your attention */}
          {isManager && data.attention && (
            <section aria-labelledby="attention-heading">
              <Card accentColor="var(--gold)">
                <CardHeader className="pb-3">
                  <CardTitle id="attention-heading">
                    Needs your attention
                  </CardTitle>
                  <CardDescription>
                    {isCore
                      ? "Club-wide items awaiting review."
                      : `Items awaiting review in ${viewerDomain ?? "your team"}.`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-3">
                  <Link
                    href="/members"
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border-stone bg-surface-2 p-4 transition-colors duration-200 hover:border-amber/50"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-text-secondary">
                        Pending approvals
                      </p>
                      <p className="mt-1 text-2xl font-semibold text-amber tabular-nums">
                        {data.attention.pendingApprovals}
                      </p>
                    </div>
                    <Users
                      className="h-5 w-5 shrink-0 text-amber/80 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>

                  <Link
                    href="/sessions"
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border-stone bg-surface-2 p-4 transition-colors duration-200 hover:border-teal/60"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-text-secondary">
                        Open sessions
                      </p>
                      <p className="mt-1 text-2xl font-semibold text-teal-text tabular-nums">
                        {data.attention.openSessions}
                      </p>
                    </div>
                    <QrCode
                      className="h-5 w-5 shrink-0 text-teal-text/80 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>

                  <Link
                    href="/tasks/manage"
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border-stone bg-surface-2 p-4 transition-colors duration-200 hover:border-gold/50"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-text-secondary">
                        Submitted tasks
                      </p>
                      <p className="mt-1 text-2xl font-semibold text-gold tabular-nums">
                        {data.attention.submittedTasks}
                      </p>
                    </div>
                    <ClipboardCheck
                      className="h-5 w-5 shrink-0 text-gold/80 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </CardContent>
              </Card>
            </section>
          )}

          {/* Middle row: Due soon + Recent uploads */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Due soon tasks */}
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Due soon</CardTitle>
                  <CardDescription>Pending tasks assigned to you</CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/tasks">
                    View all
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {data.pendingTasks.length === 0 ? (
                  <EmptyState
                    icon={CheckSquare}
                    title="All caught up"
                    description="No pending tasks require your attention right now."
                  />
                ) : (
                  <ul className="divide-y divide-border-stone">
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
                            <p className="truncate text-sm font-medium text-text-primary">
                              {row.task?.title ?? "Untitled task"}
                            </p>
                            <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                              Due: {formatDeadline(row.task?.deadline ?? null)}
                            </p>
                          </div>
                          {overdue ? (
                            <Badge variant="danger">Overdue</Badge>
                          ) : (
                            <Badge variant="neutral">
                              {formatDomainLabel(row.task?.domain, "Club-wide")}
                            </Badge>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* Recent uploads */}
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Recent uploads</CardTitle>
                  <CardDescription>Your latest certificates and work</CardDescription>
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
                    icon={FolderOpen}
                    title="No uploads yet"
                    description="Share a certificate or project to begin earning stars."
                    action={
                      <Button asChild variant="secondary" size="sm">
                        <Link href="/upload">Upload work</Link>
                      </Button>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-border-stone">
                    {data.recentUploads.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-text-primary">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                            {item.kind === "certificate" ? "Certificate" : "Work"}{" "}
                            · {formatUploadDate(item.created_at)}
                          </p>
                        </div>
                        <Badge
                          variant={item.stars_awarded > 0 ? "gold-outline" : "neutral"}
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

          {/* Top 5 leaderboard */}
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Top 5 leaderboard</CardTitle>
                <CardDescription>Highest-scoring active members</CardDescription>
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
                  icon={Trophy}
                  title="Leaderboard is quiet"
                  description="Approved members will appear here once they start earning stars."
                />
              ) : (
                <ol className="divide-y divide-border-stone">
                  {data.topLeaderboard.map((entry, idx) => {
                    const isMe = entry.id === userId;
                    return (
                      <li
                        key={entry.id}
                        className={`flex items-center gap-3 py-3 first:pt-0 last:pb-0 ${
                          isMe ? "rounded-xl bg-surface-2/60 px-2.5 -mx-2.5" : ""
                        }`}
                      >
                        <span
                          className={`w-6 shrink-0 text-center font-mono text-sm font-semibold tabular-nums ${
                            idx === 0 ? "text-gold" : "text-text-muted"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <Avatar
                          name={entry.full_name}
                          domain={entry.domain}
                          role={entry.role}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-medium text-text-primary">
                              {entry.full_name}
                            </p>
                            {isMe && (
                              <Badge variant="gold-outline" className="px-2 py-0 text-[10px]">
                                You
                              </Badge>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-text-muted">
                              {entry.member_code}
                            </span>
                            <DomainBadge
                              role={entry.role}
                              domain={entry.domain}
                              className="px-2 py-0 text-[10px]"
                            />
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 font-sans text-sm font-semibold text-gold tabular-nums">
                          <Star className="h-3.5 w-3.5" aria-hidden="true" />
                          {entry.stars}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </AppShell>
  );
}
