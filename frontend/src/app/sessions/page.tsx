"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { AppShell } from "@/components/AppShell";
import { EditSessionDialog } from "@/components/EditSessionDialog";
import { Badge } from "@/components/ui";
import {
  formatAttendanceError,
  formatSessionDateTime,
  fromSessionDatetimeLocal,
  isSessionUpcoming,
  toSessionDatetimeLocal,
} from "@/lib/attendance";
import { DOMAINS, formatDomainLabel } from "@/lib/domains";
import { getSupabaseClient, type SessionItem } from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";

interface SessionWithCount extends SessionItem {
  attendee_count: number;
}

function unwrapAttendanceCount(embed: unknown): number {
  if (!Array.isArray(embed) || embed.length === 0) return 0;
  const first = embed[0];
  if (first && typeof first === "object" && "count" in first) {
    const value = (first as { count?: unknown }).count;
    return typeof value === "number" ? value : Number(value) || 0;
  }
  return 0;
}

export default function SessionsPage() {
  const viewer = useViewer();
  const {
    configured,
    userId,
    isCore,
    isManager,
    domain: viewerDomain,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [sessions, setSessions] = useState<SessionWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [title, setTitle] = useState("");
  const [startsAtLocal, setStartsAtLocal] = useState("");
  const [sessionDomain, setSessionDomain] = useState<string>("");
  const [editingSession, setEditingSession] = useState<SessionWithCount | null>(
    null,
  );
  const [nowMs, setNowMs] = useState(0);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!configured || !userId || viewerStatus !== "active" || !isManager) {
      return;
    }

    let active = true;
    const supabase = getSupabaseClient();

    let query = supabase
      .from("sessions")
      .select(
        "id, title, domain, starts_at, is_open, created_by, attendance(count)",
      )
      .order("starts_at", { ascending: false });

    if (!isCore) {
      if (!viewerDomain) {
        queueMicrotask(() => {
          if (!active) return;
          setSessions([]);
          setError("Your profile has no assigned team domain yet.");
          setLoading(false);
        });
        return () => {
          active = false;
        };
      }
      query = query.eq("domain", viewerDomain);
    }

    query.then(({ data, error: queryError }) => {
      if (!active) return;
      setNowMs(Date.now());
      setStartsAtLocal((prev) => prev || toSessionDatetimeLocal());
      if (queryError) {
        setError(formatAttendanceError(queryError));
      } else {
        const rows = (data ?? [])
          .map((row) => ({
            id: row.id as string,
            title: row.title as string,
            domain: (row.domain as string | null) ?? null,
            starts_at: row.starts_at as string,
            is_open: Boolean(row.is_open),
            created_by: (row.created_by as string | null) ?? null,
            attendee_count: unwrapAttendanceCount(
              (row as { attendance?: unknown }).attendance,
            ),
          }))
          .sort(
            (a, b) =>
              new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime(),
          );
        setSessions(rows);
        setError(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [
    configured,
    userId,
    viewerStatus,
    isManager,
    isCore,
    viewerDomain,
    reloadToken,
  ]);

  async function handleCreateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setActionError(null);
    setActionMessage(null);

    if (!userId) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError("Please enter a session title.");
      return;
    }

    const effectiveDomain = isCore ? sessionDomain || null : viewerDomain ?? null;
    if (!isCore && !effectiveDomain) {
      setFormError("Your profile has no assigned team domain.");
      return;
    }

    const startsAtIso = fromSessionDatetimeLocal(startsAtLocal);
    if (!startsAtIso) {
      setFormError("Please choose a valid date and time.");
      return;
    }

    setCreating(true);
    try {
      const supabase = getSupabaseClient();
      const { data, error: insertError } = await supabase
        .from("sessions")
        .insert({
          title: trimmedTitle,
          domain: effectiveDomain,
          starts_at: startsAtIso,
          created_by: userId,
        })
        .select("id, title, domain, starts_at, is_open, created_by")
        .single();

      if (insertError) {
        throw insertError;
      }

      const created: SessionWithCount = {
        ...(data as SessionItem),
        attendee_count: 0,
      };
      setNowMs(Date.now());
      setSessions((prev) =>
        [created, ...prev].sort(
          (a, b) =>
            new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime(),
        ),
      );
      setTitle("");
      setStartsAtLocal(toSessionDatetimeLocal());
      setActionMessage(`Created session "${created.title}".`);
    } catch (err) {
      setFormError(formatAttendanceError(err));
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleOpen(session: SessionWithCount) {
    setTogglingId(session.id);
    setActionError(null);
    setActionMessage(null);

    const nextOpen = !session.is_open;

    try {
      const supabase = getSupabaseClient();
      const { error: updateError } = await supabase
        .from("sessions")
        .update({ is_open: nextOpen })
        .eq("id", session.id);

      if (updateError) {
        throw updateError;
      }

      setSessions((prev) =>
        prev.map((item) =>
          item.id === session.id ? { ...item, is_open: nextOpen } : item,
        ),
      );
      setActionMessage(
        nextOpen
          ? `Reopened "${session.title}".`
          : `Closed "${session.title}".`,
      );
    } catch (err) {
      setActionError(formatAttendanceError(err));
    } finally {
      setTogglingId(null);
    }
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
        <div className="space-y-4" aria-label="Loading sessions">
          <div className="h-32 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-28 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-28 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
        </div>
      )}

      {configured &&
        !isLoading &&
        !authError &&
        userId &&
        viewerStatus === "active" &&
        isManager && (
        <>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
              Sessions
            </h1>
            <p className="mt-0.5 text-sm text-stone-muted">
              Create meeting sessions, scan member QR codes, and export
              attendance reports.
            </p>
          </div>

          <section
            aria-labelledby="create-session-heading"
            className="rounded-2xl border border-stone-border bg-stone-surface p-5 shadow-lg shadow-black/25"
          >
            <h2
              id="create-session-heading"
              className="text-sm font-semibold text-stone-text"
            >
              Create a new session
            </h2>

            <form
              onSubmit={handleCreateSession}
              className="mt-3 grid gap-3 sm:grid-cols-2"
              noValidate
            >
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="session-title"
                  className="block text-xs font-medium text-text-secondary"
                >
                  Title
                </label>
                <input
                  id="session-title"
                  name="title"
                  type="text"
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Week 4 Workshop — Git & PRs"
                  disabled={creating}
                  className="min-h-11 w-full rounded-xl border border-border-stone bg-bg-app px-3.5 text-sm text-text-primary placeholder:text-text-muted transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="session-starts-at"
                  className="block text-xs font-medium text-text-secondary"
                >
                  Date and time
                </label>
                <input
                  id="session-starts-at"
                  name="starts_at"
                  type="datetime-local"
                  required
                  value={startsAtLocal}
                  onChange={(event) => setStartsAtLocal(event.target.value)}
                  disabled={creating}
                  className="min-h-11 w-full rounded-xl border border-border-stone bg-bg-app px-3.5 text-sm text-text-primary transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="session-domain"
                  className="block text-xs font-medium text-text-secondary"
                >
                  Team
                </label>
                {isCore ? (
                  <select
                    id="session-domain"
                    aria-label="Session team"
                    value={sessionDomain}
                    onChange={(event) => setSessionDomain(event.target.value)}
                    disabled={creating}
                    className="min-h-11 w-full rounded-xl border border-border-stone bg-bg-app px-3 text-sm text-text-primary focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:opacity-60"
                  >
                    <option value="">Club-wide</option>
                    {DOMAINS.map((domain) => (
                      <option key={domain} value={domain}>
                        {domain}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex min-h-11 items-center rounded-xl border border-teal-border bg-teal-soft px-3.5 text-xs font-medium text-teal-text">
                    {viewerDomain ?? "No team"}
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-fg transition hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {creating ? "Creating..." : "Create session"}
                </button>
              </div>
            </form>

            {formError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-vermilion/60 bg-vermilion/15 px-3 py-2 text-xs text-stone-text"
              >
                {formError}
              </p>
            )}
          </section>

          {actionMessage && (
            <div
              role="status"
              className="rounded-xl border border-teal/60 bg-teal/15 px-4 py-3 text-sm text-stone-text"
            >
              {actionMessage}
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="rounded-xl border border-vermilion/60 bg-vermilion/15 px-4 py-3 text-sm text-stone-text"
            >
              {actionError}
            </div>
          )}

          {error ? (
            <div
              role="alert"
              className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
            >
              <p className="font-semibold text-gold">Could not load sessions</p>
              <p className="mt-1 text-stone-text/90">{error}</p>
              <button
                type="button"
                onClick={handleRetry}
                className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-sm font-medium text-stone-text transition hover:bg-vermilion-hover"
              >
                Try again
              </button>
            </div>
          ) : sessions.length === 0 ? (
            <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
              <h2 className="text-lg font-semibold text-stone-text">
                No sessions yet
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-stone-muted">
                Create your first session above to start scanning member QR
                codes.
              </p>
            </section>
          ) : (
            <ul className="space-y-3" aria-label="Sessions list">
              {sessions.map((session) => {
                const isToggling = togglingId === session.id;
                return (
                  <li
                    key={session.id}
                    className="rounded-2xl border border-stone-border bg-stone-surface p-4 shadow-lg shadow-black/20 sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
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
                        <h2 className="mt-2 break-words text-base font-semibold text-stone-text">
                          {session.title}
                        </h2>
                      </div>

                      <div className="shrink-0 rounded-xl border border-stone-border bg-stone-bg px-3 py-1.5 text-right">
                        <p className="font-mono text-base font-semibold leading-tight text-gold tabular-nums">
                          {session.attendee_count}
                        </p>
                        <p className="text-[11px] text-stone-muted">
                          {session.attendee_count === 1
                            ? "attendee"
                            : "attendees"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-border/70 pt-3.5">
                      <Link
                        href={`/sessions/${session.id}/scan`}
                        className="inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-xs font-semibold text-stone-text transition hover:bg-vermilion-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
                      >
                        Scan
                      </Link>
                      <Link
                        href={`/sessions/${session.id}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-4 text-xs font-medium text-stone-text transition hover:bg-teal/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
                      >
                        Report
                      </Link>
                      <button
                        type="button"
                        onClick={() => setEditingSession(session)}
                        className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border-stone bg-surface-2 px-3.5 text-xs font-medium text-text-primary transition hover:border-gold-border"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleOpen(session)}
                        disabled={isToggling}
                        className="ml-auto inline-flex min-h-10 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3.5 text-xs font-medium text-stone-muted transition hover:border-gold/50 hover:text-stone-text focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isToggling
                          ? "Updating..."
                          : session.is_open
                            ? "Close session"
                            : "Reopen session"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      <EditSessionDialog
        session={editingSession}
        onOpenChange={(open) => {
          if (!open) setEditingSession(null);
        }}
        onSaved={(updated) => {
          setNowMs(Date.now());
          setSessions((prev) =>
            prev
              .map((item) =>
                item.id === updated.id
                  ? { ...item, ...updated }
                  : item,
              )
              .sort(
                (a, b) =>
                  new Date(b.starts_at).getTime() -
                  new Date(a.starts_at).getTime(),
              ),
          );
        }}
      />
    </AppShell>
  );
}
