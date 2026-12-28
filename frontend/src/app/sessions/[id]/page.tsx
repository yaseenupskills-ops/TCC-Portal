"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { AppShell } from "@/components/AppShell";
import { EditSessionDialog } from "@/components/EditSessionDialog";
import { Badge } from "@/components/ui";
import {
  buildAttendanceCsv,
  buildAttendanceCsvFilename,
  formatAttendanceError,
  formatSessionDateTime,
  isSessionUpcoming,
  unwrapProfileEmbed,
} from "@/lib/attendance";
import { formatDomainLabel } from "@/lib/domains";
import {
  getSupabaseClient,
  type SessionAttendeeRow,
  type SessionItem,
} from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";

function SessionReportContent() {
  const params = useParams<{ id: string }>();
  const sessionId = typeof params?.id === "string" ? params.id : "";

  const viewer = useViewer();
  const {
    configured,
    userId,
    isManager,
    canManageDomain,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [session, setSession] = useState<SessionItem | null>(null);
  const [attendees, setAttendees] = useState<SessionAttendeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [editing, setEditing] = useState(false);
  const [nowMs, setNowMs] = useState(0);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (
      !configured ||
      !userId ||
      viewerStatus !== "active" ||
      !isManager ||
      !sessionId
    ) {
      return;
    }

    let active = true;
    const supabase = getSupabaseClient();

    async function loadReport() {
      try {
        const [sessionRes, attendanceRes] = await Promise.all([
          supabase
            .from("sessions")
            .select("id, title, domain, starts_at, is_open, created_by")
            .eq("id", sessionId)
            .maybeSingle(),
          supabase
            .from("attendance")
            .select(
              "id, scanned_at, profiles!attendance_member_id_fkey(id, member_code, full_name, domain)",
            )
            .eq("session_id", sessionId)
            .order("scanned_at", { ascending: true }),
        ]);

        if (!active) return;
        setNowMs(Date.now());

        if (sessionRes.error) {
          throw sessionRes.error;
        }
        if (!sessionRes.data) {
          setError("Session not found.");
          setSession(null);
          return;
        }

        const loadedSession = sessionRes.data as SessionItem;
        setSession(loadedSession);

        if (!canManageDomain(loadedSession.domain)) {
          setError("This session belongs to another team.");
          return;
        }

        if (attendanceRes.error) {
          throw attendanceRes.error;
        }

        setAttendees(
          (attendanceRes.data ?? []).map((row) => ({
            id: row.id as string,
            scanned_at: row.scanned_at as string,
            profile: unwrapProfileEmbed(
              (row as { profiles?: unknown }).profiles,
            ),
          })),
        );
        setError(null);
      } catch (err) {
        if (active) setError(formatAttendanceError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadReport();

    return () => {
      active = false;
    };
  }, [
    configured,
    userId,
    viewerStatus,
    isManager,
    canManageDomain,
    sessionId,
    reloadToken,
  ]);

  function handleDownloadCsv() {
    if (!session) return;
    const csvContent = `\uFEFF${buildAttendanceCsv(attendees, session.starts_at)}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = buildAttendanceCsvFilename(session.title, session.starts_at);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const isLoading =
    configured &&
    (authLoading ||
      (Boolean(userId) && viewerStatus === "active" && isManager && loading));

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      {configured && !authLoading && authError && (
        <div
          role="alert"
          className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
        >
          <p className="font-semibold text-gold">Could not verify access</p>
          <p className="mt-1 text-stone-text/90">{authError}</p>
        </div>
      )}

      {configured &&
        !authLoading &&
        !authError &&
        userId &&
        viewerStatus === "active" &&
        !isManager && <AccessDeniedCard />}

      {isLoading && (
        <div className="space-y-4" aria-label="Loading report">
          <div className="h-24 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-64 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
        </div>
      )}

      {configured &&
        !isLoading &&
        !authError &&
        userId &&
        viewerStatus === "active" &&
        isManager && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                href="/sessions"
                className="text-xs font-medium text-gold hover:underline"
              >
                ← Back to sessions
              </Link>
              <h1 className="mt-1 break-words text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
                {session ? session.title : "Attendance report"}
              </h1>
              {session && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      session.is_open
                        ? "border-success-border bg-success-soft text-success-text"
                        : "border-stone-border bg-stone-bg text-stone-muted"
                    }`}
                  >
                    {session.is_open ? "Open" : "Closed"}
                  </span>
                  {isSessionUpcoming(session.starts_at, nowMs) && (
                    <Badge variant="amber">Upcoming</Badge>
                  )}
                  <span className="inline-flex items-center rounded-full border border-teal/60 bg-teal/20 px-2.5 py-0.5 text-xs font-medium text-stone-text">
                    {formatDomainLabel(session.domain, "Club-wide")}
                  </span>
                  <span className="text-xs text-stone-muted">
                    {formatSessionDateTime(session.starts_at)}
                  </span>
                </div>
              )}
            </div>

            {session && (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/sessions/${session.id}/scan`}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-xs font-semibold text-stone-text transition hover:bg-vermilion-hover"
                >
                  Scan QR
                </Link>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border-stone bg-surface-2 px-4 text-xs font-medium text-text-primary transition hover:border-gold-border"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  disabled={attendees.length === 0}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-4 text-xs font-medium text-stone-text transition hover:bg-teal/35 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Download CSV
                </button>
              </div>
            )}
          </div>

          {error || !session ? (
            <div
              role="alert"
              className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
            >
              <p className="font-semibold text-gold">Could not load report</p>
              <p className="mt-1 text-stone-text/90">
                {error ?? "Session not found."}
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-sm font-medium text-stone-text transition hover:bg-vermilion-hover"
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              <section className="rounded-2xl border border-stone-border bg-stone-surface p-4 shadow-lg shadow-black/25 sm:p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-stone-muted">
                  Total attendees
                </p>
                <p className="mt-1 font-mono text-3xl font-semibold text-gold tabular-nums">
                  {attendees.length}
                </p>
              </section>

              {attendees.length === 0 ? (
                <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
                  <h2 className="text-lg font-semibold text-stone-text">
                    No attendees recorded yet
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-sm text-sm text-stone-muted">
                    Open the scanner to check members into this session.
                  </p>
                  <Link
                    href={`/sessions/${session.id}/scan`}
                    className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-vermilion px-5 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover"
                  >
                    Open scanner
                  </Link>
                </section>
              ) : (
                <section
                  aria-label="Attendees table"
                  className="overflow-hidden rounded-2xl border border-stone-border bg-stone-surface shadow-lg shadow-black/25"
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-stone-border bg-stone-bg/60 text-xs uppercase tracking-wider text-stone-muted">
                        <tr>
                          <th scope="col" className="px-4 py-3 font-medium">
                            Member ID
                          </th>
                          <th scope="col" className="px-4 py-3 font-medium">
                            Name
                          </th>
                          <th scope="col" className="px-4 py-3 font-medium">
                            Domain
                          </th>
                          <th scope="col" className="px-4 py-3 font-medium">
                            Time scanned
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-border/70">
                        {attendees.map((row) => (
                          <tr
                            key={row.id}
                            className="transition hover:bg-stone-surface-elevated/60"
                          >
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-gold">
                              {row.profile?.member_code ?? "—"}
                            </td>
                            <td className="px-4 py-3 font-medium text-stone-text">
                              {row.profile?.full_name ?? "Unknown member"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className="inline-flex items-center rounded-full border border-teal/50 bg-teal/20 px-2.5 py-0.5 text-xs font-medium text-stone-text">
                                {formatDomainLabel(row.profile?.domain)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-stone-muted">
                              {formatSessionDateTime(row.scanned_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </>
      )}
      <EditSessionDialog
        session={editing ? session : null}
        onOpenChange={setEditing}
        onSaved={(updated) => {
          setNowMs(Date.now());
          setSession(updated);
        }}
      />
    </AppShell>
  );
}

export default function SessionReportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex-1 px-4 py-8">
          <div className="mx-auto w-full max-w-2xl space-y-4">
            <div className="h-20 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
            <div className="h-64 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          </div>
        </div>
      }
    >
      <SessionReportContent />
    </Suspense>
  );
}
