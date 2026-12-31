"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { AppShell } from "@/components/AppShell";
import { unwrapProfileEmbed } from "@/lib/attendance";
import { DOMAINS, formatDomainLabel, getDomainSlug, type DomainName } from "@/lib/domains";
import {
  getSupabaseClient,
  type TaskAssignmentRow,
  type TaskItem,
  type TaskStatus,
} from "@/lib/supabase";
import {
  formatDeadline,
  formatTaskError,
  formatWeekLabel,
  fromDatetimeLocalValue,
  getSafeHttpUrl,
  getTaskStatusClasses,
  getTaskStatusLabel,
  toDatetimeLocalValue,
} from "@/lib/tasks";
import { useViewer } from "@/lib/use-auth-session";

function ManageTaskDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const taskId = typeof params?.id === "string" ? params.id : "";

  const viewer = useViewer();
  const {
    configured,
    userId,
    isCore,
    isManager,
    canManageDomain,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [task, setTask] = useState<TaskItem | null>(null);
  const [assignments, setAssignments] = useState<TaskAssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Edit state
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editDomain, setEditDomain] = useState<"" | DomainName>("");
  const [editDeadlineLocal, setEditDeadlineLocal] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete state
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Assignment update state
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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
      !taskId
    ) {
      return;
    }

    let active = true;
    const supabase = getSupabaseClient();

    async function load() {
      try {
        const [taskRes, assignmentsRes] = await Promise.all([
          supabase
            .from("tasks")
            .select(
              "id, title, description, domain, deadline, week_start, created_by, created_at",
            )
            .eq("id", taskId)
            .maybeSingle(),
          supabase
            .from("task_assignments")
            .select(
              "id, task_id, member_id, status, submission_url, submission_note, submitted_at, profiles(id, member_code, full_name, domain)",
            )
            .eq("task_id", taskId)
            .order("submitted_at", { ascending: false, nullsFirst: false }),
        ]);

        if (!active) return;

        if (taskRes.error) throw taskRes.error;
        if (!taskRes.data) {
          setTask(null);
          setError("Task not found.");
          return;
        }

        const loadedTask = taskRes.data as TaskItem;
        setTask(loadedTask);

        if (!canManageDomain(loadedTask.domain)) {
          setError("This task belongs to another team.");
          return;
        }

        if (assignmentsRes.error) throw assignmentsRes.error;

        setEditTitle(loadedTask.title);
        setEditDescription(loadedTask.description ?? "");
        const matchingDomain = DOMAINS.find((d) => d === loadedTask.domain);
        setEditDomain(matchingDomain ?? "");
        setEditDeadlineLocal(toDatetimeLocalValue(loadedTask.deadline));

        const mapped: TaskAssignmentRow[] = (assignmentsRes.data ?? []).map(
          (row) => ({
            id: row.id as string,
            task_id: row.task_id as string,
            member_id: row.member_id as string,
            status: row.status as TaskStatus,
            submission_url: (row.submission_url as string | null) ?? null,
            submission_note: (row.submission_note as string | null) ?? null,
            submitted_at: (row.submitted_at as string | null) ?? null,
            profile: unwrapProfileEmbed(
              (row as { profiles?: unknown }).profiles,
            ),
          }),
        );
        setAssignments(mapped);
        setError(null);
      } catch (err) {
        if (active) setError(formatTaskError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [
    configured,
    userId,
    viewerStatus,
    isManager,
    canManageDomain,
    taskId,
    reloadToken,
  ]);

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task) return;

    setActionError(null);
    setNotice(null);

    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setActionError("Task title cannot be empty.");
      return;
    }

    setSavingEdit(true);
    try {
      const supabase = getSupabaseClient();
      const { data, error: updateError } = await supabase
        .from("tasks")
        .update({
          title: trimmedTitle,
          description: editDescription.trim() || null,
          domain: isCore ? editDomain || null : task.domain,
          deadline: fromDatetimeLocalValue(editDeadlineLocal),
        })
        .eq("id", task.id)
        .select(
          "id, title, description, domain, deadline, week_start, created_by, created_at",
        )
        .single();

      if (updateError) throw updateError;

      setTask(data as TaskItem);
      setEditing(false);
      setNotice("Task details updated.");
    } catch (err) {
      setActionError(formatTaskError(err));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteTask() {
    if (!task) return;
    setDeleting(true);
    setActionError(null);

    try {
      const supabase = getSupabaseClient();
      const { error: deleteError } = await supabase
        .from("tasks")
        .delete()
        .eq("id", task.id);

      if (deleteError) throw deleteError;

      router.replace("/tasks/manage");
    } catch (err) {
      setActionError(formatTaskError(err));
      setDeleting(false);
    }
  }

  async function handleStatusChange(
    assignment: TaskAssignmentRow,
    nextStatus: "done" | "pending",
  ) {
    setUpdatingId(assignment.id);
    setActionError(null);
    setNotice(null);

    try {
      const supabase = getSupabaseClient();
      const { error: updateError } = await supabase
        .from("task_assignments")
        .update({ status: nextStatus })
        .eq("id", assignment.id);

      if (updateError) throw updateError;

      setAssignments((prev) =>
        prev.map((row) =>
          row.id === assignment.id ? { ...row, status: nextStatus } : row,
        ),
      );
      setNotice(
        `Marked ${assignment.profile?.full_name ?? "member"} as ${getTaskStatusLabel(
          nextStatus,
        ).toLowerCase()}.`,
      );
    } catch (err) {
      setActionError(formatTaskError(err));
    } finally {
      setUpdatingId(null);
    }
  }

  const isLoading =
    configured &&
    (authLoading ||
      (Boolean(userId) && viewerStatus === "active" && isManager && loading));

  const counts = assignments.reduce(
    (acc, row) => {
      acc[row.status] += 1;
      return acc;
    },
    { pending: 0, submitted: 0, done: 0 } as Record<TaskStatus, number>,
  );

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
        <div className="space-y-4" aria-label="Loading task details">
          <div className="h-36 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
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
            <Link
              href="/tasks/manage"
              className="text-xs font-medium text-gold hover:underline"
            >
              ← Back to manage tasks
            </Link>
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

          {error || !task ? (
            <div
              role="alert"
              className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
            >
              <p className="font-semibold text-gold">Could not load task</p>
              <p className="mt-1 text-stone-text/90">
                {error ?? "Task not found."}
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
              <section className="rounded-2xl border border-stone-border bg-stone-surface p-5 shadow-lg shadow-black/25 sm:p-6">
                {editing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-4" noValidate>
                    <h1 className="text-lg font-semibold text-stone-text">
                      Edit task
                    </h1>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="edit-title"
                        className="block text-sm font-medium text-stone-text"
                      >
                        Title
                      </label>
                      <input
                        id="edit-title"
                        type="text"
                        required
                        value={editTitle}
                        onChange={(event) => setEditTitle(event.target.value)}
                        disabled={savingEdit}
                        className="min-h-11 w-full rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="edit-description"
                        className="block text-sm font-medium text-stone-text"
                      >
                        Description
                      </label>
                      <textarea
                        id="edit-description"
                        rows={3}
                        value={editDescription}
                        onChange={(event) =>
                          setEditDescription(event.target.value)
                        }
                        disabled={savingEdit}
                        className="w-full rounded-lg border border-stone-border bg-stone-bg px-3.5 py-2.5 text-sm text-stone-text focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="edit-domain"
                          className="block text-sm font-medium text-stone-text"
                        >
                          Domain
                        </label>
                        {isCore ? (
                          <select
                            id="edit-domain"
                            value={editDomain}
                            onChange={(event) =>
                              setEditDomain(
                                event.target.value as "" | DomainName,
                              )
                            }
                            disabled={savingEdit}
                            className="min-h-11 w-full rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                          >
                            <option value="">Club-wide</option>
                            {DOMAINS.map((domain) => (
                              <option key={getDomainSlug(domain)} value={domain}>
                                {domain}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="flex min-h-11 items-center rounded-lg border border-teal/60 bg-teal/20 px-3.5 text-sm font-medium text-stone-text">
                            {formatDomainLabel(task.domain, "Club-wide")}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="edit-deadline"
                          className="block text-sm font-medium text-stone-text"
                        >
                          Deadline
                        </label>
                        <input
                          id="edit-deadline"
                          type="datetime-local"
                          value={editDeadlineLocal}
                          onChange={(event) =>
                            setEditDeadlineLocal(event.target.value)
                          }
                          disabled={savingEdit}
                          className="min-h-11 w-full rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 [color-scheme:dark]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:opacity-60"
                      >
                        {savingEdit ? "Saving..." : "Save changes"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        disabled={savingEdit}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-stone-border bg-stone-bg px-4 text-sm font-medium text-stone-text transition hover:border-stone-muted"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-full border border-teal/60 bg-teal/20 px-2.5 py-0.5 text-xs font-medium text-stone-text">
                            {task.domain
                              ? formatDomainLabel(task.domain)
                              : "All / General"}
                          </span>
                          <span className="text-xs text-stone-muted">
                            Week of {formatWeekLabel(task.week_start)}
                          </span>
                        </div>
                        <h1 className="mt-2 break-words text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
                          {task.title}
                        </h1>
                        {task.description && (
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-muted">
                            {task.description}
                          </p>
                        )}
                        <p className="mt-3 text-xs text-stone-muted">
                          Deadline:{" "}
                          <span className="font-medium text-stone-text">
                            {formatDeadline(task.deadline)}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing(true)}
                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3.5 text-xs font-medium text-stone-text transition hover:border-gold/50"
                        >
                          Edit
                        </button>

                        {confirmDelete ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(false)}
                              disabled={deleting}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-muted hover:text-stone-text"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleDeleteTask}
                              disabled={deleting}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg bg-vermilion px-3 text-xs font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:opacity-60"
                            >
                              {deleting ? "Deleting..." : "Confirm delete"}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(true)}
                            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3.5 text-xs font-medium text-stone-muted transition hover:border-vermilion/70 hover:bg-vermilion/15 hover:text-stone-text"
                          >
                            Delete task
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-stone-border/70 pt-4 text-center">
                      <div className="rounded-xl border border-stone-border bg-stone-bg py-2.5">
                        <p className="font-mono text-base font-semibold text-stone-text tabular-nums">
                          {counts.pending}
                        </p>
                        <p className="text-[11px] text-stone-muted">Pending</p>
                      </div>
                      <div className="rounded-xl border border-gold/40 bg-gold/10 py-2.5">
                        <p className="font-mono text-base font-semibold text-gold tabular-nums">
                          {counts.submitted}
                        </p>
                        <p className="text-[11px] text-stone-muted">Submitted</p>
                      </div>
                      <div className="rounded-xl border border-success-border bg-success-soft py-2.5">
                        <p className="font-mono text-base font-semibold text-success-text tabular-nums">
                          {counts.done}
                        </p>
                        <p className="text-[11px] text-stone-muted">Done</p>
                      </div>
                    </div>
                  </>
                )}
              </section>

              <section
                aria-label="Assignees"
                className="overflow-hidden rounded-2xl border border-stone-border bg-stone-surface shadow-lg shadow-black/25"
              >
                <div className="border-b border-stone-border px-4 py-3 sm:px-5">
                  <h2 className="text-sm font-semibold text-stone-text">
                    Assignees ({assignments.length})
                  </h2>
                </div>

                {assignments.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-stone-muted">
                    No members are assigned to this task.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-stone-border bg-stone-bg/60 text-xs uppercase tracking-wider text-stone-muted">
                        <tr>
                          <th scope="col" className="px-4 py-3 font-medium">
                            Member
                          </th>
                          <th scope="col" className="px-4 py-3 font-medium">
                            Status
                          </th>
                          <th scope="col" className="px-4 py-3 font-medium">
                            Submission
                          </th>
                          <th scope="col" className="px-4 py-3 font-medium">
                            Submitted at
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 text-right font-medium"
                          >
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-border/70">
                        {assignments.map((row) => {
                          const safeUrl = getSafeHttpUrl(row.submission_url);
                          const isBusy = updatingId === row.id;

                          return (
                            <tr
                              key={row.id}
                              className="align-top transition hover:bg-stone-surface-elevated/50"
                            >
                              <td className="px-4 py-3">
                                <p className="font-medium text-stone-text">
                                  {row.profile?.full_name ?? "Unknown member"}
                                </p>
                                <p className="font-mono text-xs text-gold">
                                  {row.profile?.member_code ?? "—"}
                                </p>
                              </td>

                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getTaskStatusClasses(
                                    row.status,
                                  )}`}
                                >
                                  {getTaskStatusLabel(row.status)}
                                </span>
                              </td>

                              <td className="min-w-[180px] max-w-xs px-4 py-3">
                                {safeUrl ? (
                                  <a
                                    href={safeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center text-xs font-medium text-gold underline-offset-2 hover:underline break-all"
                                  >
                                    Open submission ↗
                                  </a>
                                ) : (
                                  <span className="text-xs text-stone-muted">
                                    —
                                  </span>
                                )}
                                {row.submission_note && (
                                  <p className="mt-1 break-words text-xs text-stone-muted">
                                    {row.submission_note}
                                  </p>
                                )}
                              </td>

                              <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-stone-muted">
                                {row.submitted_at
                                  ? formatDeadline(row.submitted_at)
                                  : "—"}
                              </td>

                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {row.status !== "done" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStatusChange(row, "done")
                                      }
                                      disabled={isBusy}
                                      className="inline-flex min-h-8 items-center justify-center rounded-lg border border-success-border bg-success-soft px-2.5 text-xs font-medium text-success-text transition hover:opacity-85 disabled:opacity-50"
                                    >
                                      {isBusy ? "..." : "Mark done"}
                                    </button>
                                  )}
                                  {row.status !== "pending" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleStatusChange(row, "pending")
                                      }
                                      disabled={isBusy}
                                      className="inline-flex min-h-8 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-2.5 text-xs font-medium text-stone-muted transition hover:border-gold/50 hover:text-stone-text disabled:opacity-50"
                                    >
                                      {isBusy ? "..." : "Pending"}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </AppShell>
  );
}

export default function ManageTaskDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex-1 px-4 py-8">
          <div className="mx-auto w-full max-w-4xl space-y-4">
            <div className="h-36 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
            <div className="h-64 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          </div>
        </div>
      }
    >
      <ManageTaskDetailContent />
    </Suspense>
  );
}
