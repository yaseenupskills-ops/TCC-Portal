"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui";
import {
  formatAttendanceError,
  formatSessionDateTime,
  isSessionUpcoming,
} from "@/lib/attendance";
import { formatDomainLabel } from "@/lib/domains";
import { getSupabaseClient, type MemberAttendanceRow } from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";

function unwrapSessionEmbed(embed: unknown): MemberAttendanceRow["session"] {
  if (!embed) return null;
  const candidate = Array.isArray(embed) ? embed[0] : embed;
  if (!candidate || typeof candidate !== "object") return null;
  const row = candidate as {
    id?: unknown;
    title?: unknown;
    domain?: unknown;
    starts_at?: unknown;
  };
  if (
    typeof row.id !== "string" ||
    typeof row.title !== "string" ||
    typeof row.starts_at !== "string"
  ) {
    return null;
  }
  return {
    id: row.id,
    title: row.title,
    domain: typeof row.domain === "string" ? row.domain : null,
    starts_at: row.starts_at,
  };
}

export default function AttendancePage() {
  const viewer = useViewer();
  const {
    configured,
    userId,
    domain: viewerDomain,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [history, setHistory] = useState<MemberAttendanceRow[]>([]);
  const [totalSessions, setTotalSessions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [nowMs, setNowMs] = useState(0);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!configured || !userId || viewerStatus !== "active") return;

    let active = true;
    const supabase = getSupabaseClient();

    async function loadAttendance() {
      try {
        let sessionsQuery = supabase
          .from("sessions")
          .select("id", { count: "exact", head: true });

        if (viewerDomain) {
          sessionsQuery = sessionsQuery.or(
            `domain.is.null,domain.eq."${viewerDomain.replace(/"/g, '\\"')}"`,
          );
        } else {
          sessionsQuery = sessionsQuery.is("domain", null);
        }

        const [historyRes, sessionsCountRes] = await Promise.all([
          supabase
            .from("attendance")
            .select(
              "id, session_id, scanned_at, sessions(id, title, domain, starts_at)",
            )
            .eq("member_id", userId)
            .order("scanned_at", { ascending: false }),
          sessionsQuery,
        ]);

        if (!active) return;
        setNowMs(Date.now());

        if (historyRes.error) {
          throw historyRes.error;
        }
        if (sessionsCountRes.error) {
          throw sessionsCountRes.error;
        }

        const rows: MemberAttendanceRow[] = (historyRes.data ?? [])
          .map((row) => ({
            id: row.id as string,
            session_id: row.session_id as string,
            scanned_at: row.scanned_at as string,
            session: unwrapSessionEmbed(
              (row as { sessions?: unknown }).sessions,
            ),
          }))
          .filter((row) => {
            if (!row.session?.domain) return true;
            return Boolean(viewerDomain) && row.session.domain === viewerDomain;
          })
          .sort((a, b) => {
            const ta = new Date(a.session?.starts_at ?? a.scanned_at).getTime();
            const tb = new Date(b.session?.starts_at ?? b.scanned_at).getTime();
            return tb - ta;
          });

        setHistory(rows);
        setTotalSessions(sessionsCountRes.count ?? 0);
        setError(null);
      } catch (err) {
        if (active) setError(formatAttendanceError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAttendance();

    return () => {
      active = false;
    };
  }, [configured, userId, viewerStatus, viewerDomain, reloadToken]);

  const isLoading =
    configured &&
    (authLoading || (Boolean(userId) && viewerStatus === "active" && loading));
  const attendedCount = history.length;
  const percentage =
    totalSessions > 0 ? Math.round((attendedCount / totalSessions) * 100) : 0;

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
          My attendance
        </h1>
        <p className="mt-0.5 text-sm text-stone-muted">
          Club-wide sessions and sessions for{" "}
          {viewerDomain ?? "your team"}. Show your QR code on the Profile page
          during meetings to check in.
        </p>
      </div>

      {isLoading && (
        <div className="space-y-4" aria-label="Loading attendance">
          <div className="h-28 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-20 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-20 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <div
          role="alert"
          className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
        >
          <p className="font-semibold text-gold">Could not load attendance</p>
          <p className="mt-1 text-stone-text/90">{authError ?? error}</p>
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
          <section
            aria-label="Attendance summary"
            className="rounded-2xl border border-stone-border bg-stone-surface p-5 shadow-lg shadow-black/25"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-stone-muted">
              Summary
            </p>
            <p className="mt-1.5 text-lg font-semibold text-stone-text sm:text-xl">
              Attended{" "}
              <span className="font-mono text-gold tabular-nums">
                {attendedCount}
              </span>{" "}
              of{" "}
              <span className="font-mono text-gold tabular-nums">
                {totalSessions}
              </span>{" "}
              {totalSessions === 1 ? "session" : "sessions"} (
              <span className="font-mono text-gold tabular-nums">
                {percentage}%
              </span>
              )
            </p>

            <div
              className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-stone-bg"
              role="progressbar"
              aria-valuenow={percentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Attendance percentage"
            >
              <div
                className="h-full rounded-full bg-teal transition-all"
                style={{ width: `${Math.min(percentage, 100)}%` }}
              />
            </div>
          </section>

          {history.length === 0 ? (
            <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
              <h2 className="text-lg font-semibold text-stone-text">
                No attendance recorded yet
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-stone-muted">
                When a lead scans your personal QR code at a TCC meeting, it
                will appear here.
              </p>
              <Link
                href="/profile"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-vermilion px-5 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover"
              >
                Show my QR code
              </Link>
            </section>
          ) : (
            <ul
              className="divide-y divide-stone-border/70 overflow-hidden rounded-2xl border border-stone-border bg-stone-surface shadow-lg shadow-black/25"
              aria-label="Attendance history"
            >
              {history.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words text-sm font-semibold text-stone-text sm:text-base">
                        {row.session?.title ?? "TCC Session"}
                      </p>
                      <span className="inline-flex items-center rounded-full border border-teal/50 bg-teal/20 px-2 py-0.5 text-[11px] font-medium text-stone-text">
                        {formatDomainLabel(row.session?.domain, "Club-wide")}
                      </span>
                      {row.session &&
                        isSessionUpcoming(row.session.starts_at, nowMs) && (
                          <Badge variant="amber">Upcoming</Badge>
                        )}
                    </div>
                    <p className="mt-0.5 text-xs text-stone-muted">
                      {row.session
                        ? formatSessionDateTime(row.session.starts_at)
                        : formatSessionDateTime(row.scanned_at)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="inline-flex items-center rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success-text">
                      Present
                    </span>
                    <p className="mt-1 font-mono text-[11px] text-stone-muted">
                      {formatSessionDateTime(row.scanned_at)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </AppShell>
  );
}
