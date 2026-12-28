"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { formatDomainLabel } from "@/lib/domains";
import {
  getSupabaseClient,
  type MemberTaskAssignmentRow,
  type TaskStatus,
} from "@/lib/supabase";
import {
  formatDeadline,
  formatTaskError,
  formatWeekLabel,
  getCurrentWeekStartUtc,
  getSafeHttpUrl,
  getTaskStatusClasses,
  getTaskStatusLabel,
  isTaskOverdue,
  unwrapTaskEmbed,
  validateSubmissionUrl,
} from "@/lib/tasks";
import { useViewer } from "@/lib/use-auth-session";

const SECTIONS: readonly {
  status: TaskStatus;
  title: string;
  emptyText: string;
}[] = [
  {
    status: "pending",
    title: "Pending",
    emptyText: "No pending tasks right now.",
  },
  {
    status: "submitted",
    title: "Submitted",
    emptyText: "Nothing waiting for review.",
  },
  {
    status: "done",
    title: "Done",
    emptyText: "Completed tasks will appear here.",
  },
];

export default function MyTasksPage() {
  const viewer = useViewer();
  const {
    configured,
    userId,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [currentWeekStart, setCurrentWeekStart] = useState<string>("");
  const [nowMs, setNowMs] = useState<number>(0);

  const [assignments, setAssignments] = useState<MemberTaskAssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [showEarlier, setShowEarlier] = useState(false);

  // Submission form state
  const [openFormId, setOpenFormId] = useState<string | null>(null);
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [submissionNote, setSubmissionNote] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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
      .from("task_assignments")
      .select(
        "id, task_id, member_id, status, submission_url, submission_note, submitted_at, tasks(id, title, description, domain, deadline, week_start, created_by, created_at)",
      )
      .eq("member_id", userId)
      .then(({ data, error: queryError }) => {
        if (!active) return;
        setCurrentWeekStart(getCurrentWeekStartUtc());
        setNowMs(Date.now());
        if (queryError) {
          setError(formatTaskError(queryError));
        } else {
          const rows: MemberTaskAssignmentRow[] = (data ?? []).map((row) => ({
            id: row.id as string,
            task_id: row.task_id as string,
            member_id: row.member_id as string,
            status: row.status as TaskStatus,
            submission_url: (row.submission_url as string | null) ?? null,
            submission_note: (row.submission_note as string | null) ?? null,
            submitted_at: (row.submitted_at as string | null) ?? null,
            task: unwrapTaskEmbed((row as { tasks?: unknown }).tasks),
          }));

          rows.sort((a, b) => {
            const da = a.task?.deadline
              ? new Date(a.task.deadline).getTime()
              : Number.MAX_SAFE_INTEGER;
            const db = b.task?.deadline
              ? new Date(b.task.deadline).getTime()
              : Number.MAX_SAFE_INTEGER;
            return da - db;
          });

          setAssignments(rows);
          setError(null);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [configured, userId, viewerStatus, reloadToken]);

  const visibleAssignments = useMemo(() => {
    if (showEarlier || !currentWeekStart) return assignments;
    return assignments.filter(
      (row) => (row.task?.week_start ?? "") >= currentWeekStart,
    );
  }, [assignments, showEarlier, currentWeekStart]);

  const earlierCount = useMemo(
    () =>
      currentWeekStart
        ? assignments.filter(
            (row) =>
              row.task?.week_start && row.task.week_start < currentWeekStart,
          ).length
        : 0,
    [assignments, currentWeekStart],
  );

  function openSubmissionForm(row: MemberTaskAssignmentRow) {
    setOpenFormId(row.id);
    setSubmissionUrl(row.submission_url ?? "");
    setSubmissionNote(row.submission_note ?? "");
    setActionError(null);
    setNotice(null);
  }

  async function handleSubmitWork(
    event: FormEvent<HTMLFormElement>,
    row: MemberTaskAssignmentRow,
  ) {
    event.preventDefault();
    setActionError(null);
    setNotice(null);

    const urlError = validateSubmissionUrl(submissionUrl);
    if (urlError) {
      setActionError(urlError);
      return;
    }

    const trimmedUrl = submissionUrl.trim();
    const trimmedNote = submissionNote.trim();

    setSubmittingId(row.id);
    try {
      const supabase = getSupabaseClient();
      const { data, error: updateError } = await supabase
        .from("task_assignments")
        .update({
          status: "submitted",
          submission_url: trimmedUrl,
          submission_note: trimmedNote || null,
        })
        .eq("id", row.id)
        .select("id, status, submission_url, submission_note, submitted_at")
        .single();

      if (updateError) {
        throw updateError;
      }

      setAssignments((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? {
                ...item,
                status: data.status as TaskStatus,
                submission_url: (data.submission_url as string | null) ?? null,
                submission_note:
                  (data.submission_note as string | null) ?? null,
                submitted_at: (data.submitted_at as string | null) ?? null,
              }
            : item,
        ),
      );
      setOpenFormId(null);
      setNotice(
        row.status === "submitted"
          ? `Updated submission for "${row.task?.title ?? "task"}".`
          : `Submitted "${row.task?.title ?? "task"}" for review.`,
      );
    } catch (err) {
      setActionError(formatTaskError(err));
    } finally {
      setSubmittingId(null);
    }
  }

  const isLoading = configured && (authLoading || (Boolean(userId) && loading));

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
            My tasks
          </h1>
          <p className="mt-0.5 text-sm text-stone-muted">
            {currentWeekStart
              ? `Week starting ${formatWeekLabel(currentWeekStart)} (UTC)`
              : "Your weekly tasks board"}
          </p>
        </div>

        {earlierCount > 0 && !isLoading && (
          <button
            type="button"
            onClick={() => setShowEarlier((prev) => !prev)}
            aria-pressed={showEarlier}
            className={`inline-flex min-h-9 items-center justify-center rounded-lg border px-3.5 text-xs font-medium transition ${
              showEarlier
                ? "border-gold/60 bg-gold/15 text-gold"
                : "border-stone-border bg-stone-surface text-stone-muted hover:text-stone-text"
            }`}
          >
            {showEarlier
              ? "Show this week only"
              : `Show earlier weeks (+${earlierCount})`}
          </button>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-teal/60 bg-teal/15 px-4 py-3 text-sm text-stone-text"
        >
          {notice}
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

      {isLoading && (
        <div className="grid gap-4 md:grid-cols-3" aria-label="Loading tasks">
          {[0, 1, 2].map((col) => (
            <div
              key={col}
              className="h-56 animate-pulse rounded-2xl border border-stone-border bg-stone-surface"
            />
          ))}
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <div
          role="alert"
          className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
        >
          <p className="font-semibold text-gold">Could not load tasks</p>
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
          {visibleAssignments.length === 0 ? (
            <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
              <h2 className="text-lg font-semibold text-stone-text">
                {showEarlier
                  ? "No tasks assigned yet"
                  : "No tasks for this week"}
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-stone-muted">
                {earlierCount > 0 && !showEarlier
                  ? "You are all clear this week. Toggle earlier weeks to view past tasks."
                  : "When a lead assigns you a weekly task, it will appear on this board."}
              </p>
            </section>
          ) : (
            <div className="grid gap-5 md:grid-cols-3 md:items-start">
              {SECTIONS.map((section) => {
                const items = visibleAssignments.filter(
                  (row) => row.status === section.status,
                );

                return (
                  <section
                    key={section.status}
                    aria-label={`${section.title} tasks`}
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-stone-border pb-2">
                      <h2 className="text-sm font-semibold text-stone-text">
                        {section.title}
                      </h2>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-xs font-medium tabular-nums ${getTaskStatusClasses(
                          section.status,
                        )}`}
                      >
                        {items.length}
                      </span>
                    </div>

                    {items.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-stone-border bg-stone-surface/40 px-3 py-5 text-center text-xs text-stone-muted">
                        {section.emptyText}
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {items.map((row) => {
                          const task = row.task;
                          const overdue = isTaskOverdue(
                            task?.deadline ?? null,
                            row.status,
                            nowMs,
                          );
                          const safeUrl = getSafeHttpUrl(row.submission_url);
                          const isEditingSubmission = openFormId === row.id;
                          const isSubmitting = submittingId === row.id;

                          return (
                            <li
                              key={row.id}
                              className="rounded-2xl border border-stone-border bg-stone-surface p-4 shadow-lg shadow-black/20"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center rounded-full border border-teal/60 bg-teal/20 px-2 py-0.5 text-[11px] font-medium text-stone-text">
                                  {task?.domain
                                    ? formatDomainLabel(task.domain)
                                    : "General"}
                                </span>
                                {overdue && (
                                  <span className="inline-flex items-center rounded-full border border-danger-border bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger-text">
                                    Overdue
                                  </span>
                                )}
                              </div>

                              <h3 className="mt-2 break-words text-sm font-semibold text-stone-text">
                                {task?.title ?? "Untitled task"}
                              </h3>

                              {task?.description && (
                                <p className="mt-1.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-stone-muted">
                                  {task.description}
                                </p>
                              )}

                              <p className="mt-2.5 text-[11px] text-stone-muted">
                                Due:{" "}
                                <span
                                  className={
                                    overdue
                                      ? "font-medium text-danger-text"
                                      : "text-stone-text/90"
                                  }
                                >
                                  {formatDeadline(task?.deadline ?? null)}
                                </span>
                              </p>

                              {(safeUrl || row.submission_note) &&
                                !isEditingSubmission && (
                                  <div className="mt-3 rounded-lg border border-stone-border bg-stone-bg p-2.5 text-xs">
                                    {safeUrl && (
                                      <a
                                        href={safeUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-medium text-gold underline-offset-2 hover:underline break-all"
                                      >
                                        View submission ↗
                                      </a>
                                    )}
                                    {row.submission_note && (
                                      <p className="mt-1 break-words text-stone-muted">
                                        {row.submission_note}
                                      </p>
                                    )}
                                    {row.submitted_at && (
                                      <p className="mt-1 font-mono text-[10px] text-stone-muted">
                                        {formatDeadline(row.submitted_at)}
                                      </p>
                                    )}
                                  </div>
                                )}

                              {row.status !== "done" && (
                                <div className="mt-3 border-t border-stone-border/70 pt-3">
                                  {isEditingSubmission ? (
                                    <form
                                      onSubmit={(event) =>
                                        handleSubmitWork(event, row)
                                      }
                                      className="space-y-2.5"
                                      noValidate
                                    >
                                      <div className="space-y-1">
                                        <label
                                          htmlFor={`url-${row.id}`}
                                          className="block text-[11px] font-medium text-stone-text"
                                        >
                                          Submission link
                                        </label>
                                        <input
                                          id={`url-${row.id}`}
                                          type="url"
                                          required
                                          value={submissionUrl}
                                          onChange={(event) =>
                                            setSubmissionUrl(event.target.value)
                                          }
                                          placeholder="https://github.com/..."
                                          disabled={isSubmitting}
                                          className="min-h-10 w-full rounded-lg border border-stone-border bg-stone-bg px-3 text-xs text-stone-text placeholder:text-stone-muted/70 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                                        />
                                      </div>

                                      <div className="space-y-1">
                                        <label
                                          htmlFor={`note-${row.id}`}
                                          className="block text-[11px] font-medium text-stone-text"
                                        >
                                          Note{" "}
                                          <span className="font-normal text-stone-muted">
                                            (optional)
                                          </span>
                                        </label>
                                        <textarea
                                          id={`note-${row.id}`}
                                          rows={2}
                                          value={submissionNote}
                                          onChange={(event) =>
                                            setSubmissionNote(
                                              event.target.value,
                                            )
                                          }
                                          placeholder="Anything your lead should know"
                                          disabled={isSubmitting}
                                          className="w-full rounded-lg border border-stone-border bg-stone-bg px-3 py-2 text-xs text-stone-text placeholder:text-stone-muted/70 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                                        />
                                      </div>

                                      <div className="flex items-center gap-2">
                                        <button
                                          type="submit"
                                          disabled={isSubmitting}
                                          className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg bg-vermilion px-3 text-xs font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:opacity-60"
                                        >
                                          {isSubmitting
                                            ? "Saving..."
                                            : row.status === "submitted"
                                              ? "Update"
                                              : "Submit"}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setOpenFormId(null)}
                                          disabled={isSubmitting}
                                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-muted hover:text-stone-text"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </form>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => openSubmissionForm(row)}
                                      className={`inline-flex min-h-9 w-full items-center justify-center rounded-lg px-3 text-xs font-semibold transition ${
                                        row.status === "pending"
                                          ? "bg-vermilion text-stone-text hover:bg-vermilion-hover"
                                          : "border border-gold/50 bg-gold/10 text-gold hover:bg-gold/20"
                                      }`}
                                    >
                                      {row.status === "pending"
                                        ? "Submit work"
                                        : "Update submission"}
                                    </button>
                                  )}
                                </div>
                              )}

                              {row.status === "done" && (
                                <p className="mt-3 text-[11px] font-medium text-success-text">
                                  ✓ {getTaskStatusLabel(row.status)}
                                </p>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
