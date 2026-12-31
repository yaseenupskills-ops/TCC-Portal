"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { AppShell } from "@/components/AppShell";
import { DOMAINS, formatDomainLabel, getDomainSlug, type DomainName } from "@/lib/domains";
import {
  getSupabaseClient,
  type AssigneeProfile,
  type TaskItem,
  type TaskStatus,
} from "@/lib/supabase";
import {
  formatDeadline,
  formatTaskError,
  formatWeekLabel,
  fromDatetimeLocalValue,
  getCurrentWeekStartUtc,
} from "@/lib/tasks";
import { useViewer } from "@/lib/use-auth-session";

type AudienceMode = "all" | "picked";

interface TaskCounts {
  pending: number;
  submitted: number;
  done: number;
}

interface TaskWithCounts extends TaskItem {
  counts: TaskCounts;
}

function countStatuses(embed: unknown): TaskCounts {
  const counts: TaskCounts = { pending: 0, submitted: 0, done: 0 };
  if (!Array.isArray(embed)) return counts;
  for (const row of embed) {
    if (!row || typeof row !== "object") continue;
    const status = (row as { status?: unknown }).status as TaskStatus | undefined;
    if (status === "pending" || status === "submitted" || status === "done") {
      counts[status] += 1;
    }
  }
  return counts;
}

export default function ManageTasksPage() {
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

  const [currentWeekStart, setCurrentWeekStart] = useState<string>("");
  const [tasks, setTasks] = useState<TaskWithCounts[]>([]);
  const [profiles, setProfiles] = useState<AssigneeProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [showEarlier, setShowEarlier] = useState(false);

  // Create form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<"" | DomainName>("");
  const [deadlineLocal, setDeadlineLocal] = useState("");
  const [audienceMode, setAudienceMode] = useState<AudienceMode>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [pickedIds, setPickedIds] = useState<Set<string>>(new Set());

  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const effectiveDomain = isCore ? selectedDomain || null : viewerDomain ?? null;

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

    async function load() {
      try {
        let tasksQuery = supabase
          .from("tasks")
          .select(
            "id, title, description, domain, deadline, week_start, created_by, created_at, task_assignments(status)",
          )
          .order("week_start", { ascending: false })
          .order("created_at", { ascending: false });

        let profilesQuery = supabase
          .from("profiles")
          .select("id, member_code, full_name, domain, role, status")
          .eq("status", "active")
          .order("full_name", { ascending: true });

        if (!isCore) {
          if (!viewerDomain) {
            setTasks([]);
            setProfiles([]);
            setError("Your profile has no assigned team domain yet.");
            setLoading(false);
            return;
          }
          tasksQuery = tasksQuery.eq("domain", viewerDomain);
          profilesQuery = profilesQuery.eq("domain", viewerDomain);
        }

        const [tasksRes, profilesRes] = await Promise.all([
          tasksQuery,
          profilesQuery,
        ]);

        if (!active) return;
        setCurrentWeekStart(getCurrentWeekStartUtc());

        if (tasksRes.error) throw tasksRes.error;
        if (profilesRes.error) throw profilesRes.error;

        const mappedTasks: TaskWithCounts[] = (tasksRes.data ?? []).map(
          (row) => ({
            id: row.id as string,
            title: row.title as string,
            description: (row.description as string | null) ?? null,
            domain: (row.domain as string | null) ?? null,
            deadline: (row.deadline as string | null) ?? null,
            week_start: row.week_start as string,
            created_by: (row.created_by as string | null) ?? null,
            created_at: row.created_at as string,
            counts: countStatuses(
              (row as { task_assignments?: unknown }).task_assignments,
            ),
          }),
        );

        setTasks(mappedTasks);
        setProfiles((profilesRes.data ?? []) as AssigneeProfile[]);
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
    isCore,
    viewerDomain,
    reloadToken,
  ]);

  // Only active members eligible for the task's domain (all active for club-wide).
  const eligibleProfiles = useMemo(() => {
    if (!effectiveDomain) return profiles;
    return profiles.filter((profile) => profile.domain === effectiveDomain);
  }, [profiles, effectiveDomain]);

  const filteredProfiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return eligibleProfiles;
    return eligibleProfiles.filter(
      (profile) =>
        profile.full_name.toLowerCase().includes(query) ||
        profile.member_code.toLowerCase().includes(query),
    );
  }, [eligibleProfiles, searchQuery]);

  const targetMemberIds = useMemo(() => {
    if (audienceMode === "all") {
      return eligibleProfiles.map((profile) => profile.id);
    }
    const eligibleSet = new Set(eligibleProfiles.map((p) => p.id));
    return Array.from(pickedIds).filter((id) => eligibleSet.has(id));
  }, [audienceMode, eligibleProfiles, pickedIds]);

  const visibleTasks = useMemo(() => {
    if (showEarlier || !currentWeekStart) return tasks;
    return tasks.filter((task) => task.week_start >= currentWeekStart);
  }, [tasks, showEarlier, currentWeekStart]);

  const earlierCount = useMemo(
    () =>
      currentWeekStart
        ? tasks.filter((task) => task.week_start < currentWeekStart).length
        : 0,
    [tasks, currentWeekStart],
  );

  function togglePicked(id: string) {
    setPickedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    if (!userId) return;

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (!trimmedTitle) {
      setFormError("Please enter a task title.");
      return;
    }

    if (!isCore && !effectiveDomain) {
      setFormError("Your profile has no assigned team domain.");
      return;
    }

    const uniqueMemberIds = Array.from(new Set(targetMemberIds));
    if (uniqueMemberIds.length === 0) {
      setFormError(
        audienceMode === "picked"
          ? "Please select at least one active member."
          : effectiveDomain
            ? `No active members found in ${effectiveDomain}.`
            : "No active members are available to assign this task to.",
      );
      return;
    }

    const deadlineIso = fromDatetimeLocalValue(deadlineLocal);

    setCreating(true);
    const supabase = getSupabaseClient();

    try {
      const { data: createdTask, error: taskError } = await supabase
        .from("tasks")
        .insert({
          title: trimmedTitle,
          description: trimmedDescription || null,
          domain: effectiveDomain,
          deadline: deadlineIso,
          created_by: userId,
        })
        .select(
          "id, title, description, domain, deadline, week_start, created_by, created_at",
        )
        .single();

      if (taskError) {
        throw taskError;
      }

      const taskRow = createdTask as TaskItem;
      const assignmentsPayload = uniqueMemberIds.map((memberId) => ({
        task_id: taskRow.id,
        member_id: memberId,
      }));

      const { error: assignError } = await supabase
        .from("task_assignments")
        .upsert(assignmentsPayload, {
          onConflict: "task_id,member_id",
          ignoreDuplicates: true,
        });

      if (assignError) {
        throw assignError;
      }

      const newTask: TaskWithCounts = {
        ...taskRow,
        counts: {
          pending: uniqueMemberIds.length,
          submitted: 0,
          done: 0,
        },
      };

      setTasks((prev) => [newTask, ...prev]);
      setTitle("");
      setDescription("");
      setSelectedDomain("");
      setDeadlineLocal("");
      setPickedIds(new Set());
      setSearchQuery("");
      setSuccessMessage(
        `Created "${newTask.title}" and assigned it to ${uniqueMemberIds.length} ${
          uniqueMemberIds.length === 1 ? "member" : "members"
        }.`,
      );
    } catch (err) {
      setFormError(formatTaskError(err));
    } finally {
      setCreating(false);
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
        <div className="space-y-4" aria-label="Loading tasks manager">
          <div className="h-72 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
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
                Manage tasks
              </h1>
              <p className="mt-0.5 text-sm text-stone-muted">
                {isCore
                  ? "Create club-wide or team weekly tasks and review submissions."
                  : `Create weekly tasks and review submissions for ${
                      viewerDomain ?? "your team"
                    }.`}
              </p>
            </div>

            <section
              aria-labelledby="create-task-heading"
              className="rounded-2xl border border-stone-border bg-stone-surface p-5 shadow-lg shadow-black/25 sm:p-6"
            >
              <h2
                id="create-task-heading"
                className="text-base font-semibold text-stone-text"
              >
                Create a weekly task
              </h2>

              {successMessage && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-teal/60 bg-teal/15 px-4 py-3 text-sm text-stone-text"
                >
                  {successMessage}
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-vermilion/60 bg-vermilion/15 px-4 py-3 text-sm text-stone-text"
                >
                  {formError}
                </div>
              )}

              <form
                onSubmit={handleCreateTask}
                className="mt-4 space-y-4"
                noValidate
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label
                      htmlFor="task-title"
                      className="block text-sm font-medium text-stone-text"
                    >
                      Title
                    </label>
                    <input
                      id="task-title"
                      type="text"
                      required
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="e.g. Build a responsive landing card"
                      disabled={creating}
                      className="min-h-11 w-full rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text placeholder:text-stone-muted/70 transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:opacity-60"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label
                      htmlFor="task-description"
                      className="block text-sm font-medium text-stone-text"
                    >
                      Description{" "}
                      <span className="font-normal text-stone-muted">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      id="task-description"
                      rows={3}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Instructions, deliverables, or helpful links"
                      disabled={creating}
                      className="w-full rounded-lg border border-stone-border bg-stone-bg px-3.5 py-2.5 text-sm text-stone-text placeholder:text-stone-muted/70 transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:opacity-60"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="task-domain"
                      className="block text-sm font-medium text-stone-text"
                    >
                      Team
                    </label>
                    {isCore ? (
                      <select
                        id="task-domain"
                        value={selectedDomain}
                        onChange={(event) => {
                          setSelectedDomain(
                            event.target.value as "" | DomainName,
                          );
                          setPickedIds(new Set());
                        }}
                        disabled={creating}
                        className="min-h-11 w-full rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:opacity-60"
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
                        {viewerDomain ?? "No team"}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="task-deadline"
                      className="block text-sm font-medium text-stone-text"
                    >
                      Deadline{" "}
                      <span className="font-normal text-stone-muted">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="task-deadline"
                      type="datetime-local"
                      value={deadlineLocal}
                      onChange={(event) => setDeadlineLocal(event.target.value)}
                      disabled={creating}
                      className="min-h-11 w-full rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:opacity-60 [color-scheme:dark]"
                    />
                  </div>
                </div>

                <fieldset className="space-y-3 rounded-xl border border-stone-border bg-stone-bg/60 p-4">
                  <legend className="px-1 text-sm font-medium text-stone-text">
                    Assign to active members
                    {effectiveDomain ? ` (${effectiveDomain})` : " (all teams)"}
                  </legend>

                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        {
                          value: "all",
                          label: effectiveDomain
                            ? `All active in ${effectiveDomain}`
                            : "All active members",
                        },
                        { value: "picked", label: "Pick members" },
                      ] as const
                    ).map((mode) => {
                      const selected = audienceMode === mode.value;
                      return (
                        <button
                          key={mode.value}
                          type="button"
                          onClick={() => {
                            setAudienceMode(mode.value);
                            setFormError(null);
                          }}
                          disabled={creating}
                          aria-pressed={selected}
                          className={`min-h-9 rounded-lg border px-3.5 text-xs font-medium transition ${
                            selected
                              ? "border-gold/70 bg-vermilion/25 text-gold"
                              : "border-stone-border bg-stone-surface text-stone-muted hover:text-stone-text"
                          }`}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>

                  {audienceMode === "picked" && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(event) =>
                            setSearchQuery(event.target.value)
                          }
                          placeholder="Search by name or member ID..."
                          disabled={creating}
                          className="min-h-10 min-w-[200px] flex-1 rounded-lg border border-stone-border bg-stone-bg px-3 text-sm text-stone-text placeholder:text-stone-muted/70 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                        />
                        {pickedIds.size > 0 && (
                          <button
                            type="button"
                            onClick={() => setPickedIds(new Set())}
                            className="min-h-10 rounded-lg border border-stone-border bg-stone-surface px-3 text-xs font-medium text-stone-muted transition hover:text-stone-text"
                          >
                            Clear ({pickedIds.size})
                          </button>
                        )}
                      </div>

                      <div className="max-h-56 divide-y divide-stone-border/60 overflow-y-auto rounded-lg border border-stone-border bg-stone-bg">
                        {filteredProfiles.length === 0 ? (
                          <p className="px-3 py-4 text-center text-xs text-stone-muted">
                            No matching active members found.
                          </p>
                        ) : (
                          filteredProfiles.map((profile) => {
                            const checked = pickedIds.has(profile.id);
                            return (
                              <label
                                key={profile.id}
                                className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm transition ${
                                  checked
                                    ? "bg-vermilion/15"
                                    : "hover:bg-stone-surface/60"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePicked(profile.id)}
                                  className="h-4 w-4 rounded border-stone-border accent-primary"
                                />
                                <span className="min-w-0 flex-1 truncate font-medium text-stone-text">
                                  {profile.full_name}
                                </span>
                                <span className="shrink-0 font-mono text-xs text-gold">
                                  {profile.member_code}
                                </span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-stone-muted">
                    Will assign to{" "}
                    <span className="font-mono font-semibold text-gold tabular-nums">
                      {targetMemberIds.length}
                    </span>{" "}
                    active{" "}
                    {targetMemberIds.length === 1 ? "member" : "members"}.
                  </p>
                </fieldset>

                <button
                  type="submit"
                  disabled={creating}
                  className="flex min-h-11 w-full items-center justify-center rounded-xl bg-vermilion px-5 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {creating ? "Creating & assigning..." : "Create task"}
                </button>
              </form>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div>
                <h2 className="text-lg font-semibold text-stone-text">
                  {showEarlier ? "All tasks" : "This week's tasks"}
                </h2>
                <p className="text-xs text-stone-muted">
                  {currentWeekStart
                    ? `Week starting ${formatWeekLabel(currentWeekStart)} (UTC)`
                    : "Current week"}
                </p>
              </div>

              {earlierCount > 0 && (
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

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
              >
                <p className="font-semibold text-gold">Could not load tasks</p>
                <p className="mt-1 text-stone-text/90">{error}</p>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-sm font-medium text-stone-text transition hover:bg-vermilion-hover"
                >
                  Try again
                </button>
              </div>
            ) : visibleTasks.length === 0 ? (
              <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
                <h3 className="text-base font-semibold text-stone-text">
                  {showEarlier
                    ? "No tasks created yet"
                    : "No tasks for this week yet"}
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-sm text-stone-muted">
                  {earlierCount > 0 && !showEarlier
                    ? "Create a task above or toggle earlier weeks to review past assignments."
                    : "Use the form above to assign your first weekly task."}
                </p>
              </section>
            ) : (
              <ul className="space-y-3" aria-label="Created tasks">
                {visibleTasks.map((task) => (
                  <li
                    key={task.id}
                    className="rounded-2xl border border-stone-border bg-stone-surface p-4 shadow-lg shadow-black/20 transition hover:border-gold/40 sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-full border border-teal/60 bg-teal/20 px-2.5 py-0.5 text-xs font-medium text-stone-text">
                            {formatDomainLabel(task.domain, "Club-wide")}
                          </span>
                          <span className="text-xs text-stone-muted">
                            Week of {formatWeekLabel(task.week_start)}
                          </span>
                        </div>

                        <h3 className="mt-2 break-words text-base font-semibold text-stone-text">
                          {task.title}
                        </h3>

                        <p className="mt-1 text-xs text-stone-muted">
                          Due:{" "}
                          <span className="text-stone-text/90">
                            {formatDeadline(task.deadline)}
                          </span>
                        </p>
                      </div>

                      <Link
                        href={`/tasks/manage/${task.id}`}
                        className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-3.5 text-xs font-medium text-stone-text transition hover:bg-teal/35"
                      >
                        Review &amp; edit
                      </Link>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-border/70 pt-3 text-center">
                      <div className="rounded-lg border border-stone-border bg-stone-bg py-2">
                        <p className="font-mono text-sm font-semibold text-stone-text tabular-nums">
                          {task.counts.pending}
                        </p>
                        <p className="text-[11px] text-stone-muted">Pending</p>
                      </div>
                      <div className="rounded-lg border border-gold/40 bg-gold/10 py-2">
                        <p className="font-mono text-sm font-semibold text-gold tabular-nums">
                          {task.counts.submitted}
                        </p>
                        <p className="text-[11px] text-stone-muted">
                          Submitted
                        </p>
                      </div>
                      <div className="rounded-lg border border-success-border bg-success-soft py-2">
                        <p className="font-mono text-sm font-semibold text-success-text tabular-nums">
                          {task.counts.done}
                        </p>
                        <p className="text-[11px] text-stone-muted">Done</p>
                      </div>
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
