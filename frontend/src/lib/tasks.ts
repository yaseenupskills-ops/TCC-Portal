import type { TaskItem, TaskStatus } from "@/lib/supabase";

/**
 * Returns YYYY-MM-DD for Monday of the current UTC week, matching Postgres
 * `date_trunc('week', now())::date`.
 */
export function getCurrentWeekStartUtc(reference: Date = new Date()): string {
  const utcDate = new Date(
    Date.UTC(
      reference.getUTCFullYear(),
      reference.getUTCMonth(),
      reference.getUTCDate(),
    ),
  );
  const day = utcDate.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  utcDate.setUTCDate(utcDate.getUTCDate() + diffToMonday);
  return utcDate.toISOString().slice(0, 10);
}

export function isTaskOverdue(
  deadline: string | null,
  status: TaskStatus,
  nowMs: number = Date.now(),
): boolean {
  if (!deadline || status !== "pending") return false;
  const parsed = new Date(deadline).getTime();
  if (Number.isNaN(parsed)) return false;
  return parsed < nowMs;
}

export function formatDeadline(isoString: string | null): string {
  if (!isoString) return "No deadline";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatWeekLabel(weekStart: string): string {
  const date = new Date(`${weekStart}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return weekStart;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function toDatetimeLocalValue(isoString: string | null): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocalValue(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function getSafeHttpUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function validateSubmissionUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return "Please enter a submission link.";
  }
  if (!getSafeHttpUrl(trimmed)) {
    return "Submission link must be a valid URL starting with https:// or http://.";
  }
  return null;
}

export function getTaskStatusLabel(status: TaskStatus): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "submitted":
      return "Submitted";
    case "done":
      return "Done";
  }
}

export function getTaskStatusClasses(status: TaskStatus): string {
  switch (status) {
    case "pending":
      return "border-stone-border bg-stone-bg text-stone-muted";
    case "submitted":
      return "border-gold/60 bg-gold/15 text-gold";
    case "done":
      return "border-emerald-500/50 bg-emerald-500/15 text-emerald-300";
  }
}

export function unwrapTaskEmbed(embed: unknown): TaskItem | null {
  if (!embed) return null;
  const candidate = Array.isArray(embed) ? embed[0] : embed;
  if (!candidate || typeof candidate !== "object") return null;
  const row = candidate as Partial<TaskItem>;
  if (typeof row.id !== "string" || typeof row.title !== "string") {
    return null;
  }
  return {
    id: row.id,
    title: row.title,
    description: typeof row.description === "string" ? row.description : null,
    domain: typeof row.domain === "string" ? row.domain : null,
    deadline: typeof row.deadline === "string" ? row.deadline : null,
    week_start: typeof row.week_start === "string" ? row.week_start : "",
    created_by: typeof row.created_by === "string" ? row.created_by : null,
    created_at: typeof row.created_at === "string" ? row.created_at : "",
  };
}

interface SupabaseLikeError {
  code?: string;
  message?: string;
}

export function formatTaskError(error: unknown): string {
  const err = (error ?? {}) as SupabaseLikeError;
  const code = typeof err.code === "string" ? err.code : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof err.message === "string"
        ? err.message
        : "Something went wrong. Please try again.";

  const lower = message.toLowerCase();

  if (lower.includes("only leads can mark a task as done")) {
    return "Only leads can mark a task as done. Your update was not saved.";
  }
  if (lower.includes("cannot change the assignment itself")) {
    return "You cannot change who this task is assigned to.";
  }
  if (code === "42501" || lower.includes("row-level security")) {
    return "You do not have permission to perform this action.";
  }
  if (code === "22P02" || lower.includes("invalid input syntax for type uuid")) {
    return "Task not found.";
  }
  if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
    return "Network error. Check your internet connection and try again.";
  }

  return message;
}
