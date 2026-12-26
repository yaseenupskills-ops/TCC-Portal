import { formatDomainLabel } from "@/lib/domains";
import type {
  AttendanceProfileSnippet,
  SessionAttendeeRow,
} from "@/lib/supabase";

export function normalizeMemberCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function formatSessionDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatSessionDateTime(isoString: string): string {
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

export function formatScanTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

/**
 * Supabase can return an embedded FK relation as an object or single-item array
 * depending on inferred types. This normalizes it safely.
 */
export function unwrapProfileEmbed(
  embed: unknown,
): AttendanceProfileSnippet | null {
  if (!embed) return null;
  const candidate = Array.isArray(embed) ? embed[0] : embed;
  if (!candidate || typeof candidate !== "object") return null;
  const row = candidate as Partial<AttendanceProfileSnippet>;
  if (typeof row.member_code !== "string" || typeof row.full_name !== "string") {
    return null;
  }
  return {
    id: typeof row.id === "string" ? row.id : undefined,
    member_code: row.member_code,
    full_name: row.full_name,
    domain: typeof row.domain === "string" ? row.domain : null,
  };
}

interface SupabaseLikeError {
  code?: string;
  message?: string;
}

export function formatAttendanceError(error: unknown): string {
  const err = (error ?? {}) as SupabaseLikeError;
  const code = typeof err.code === "string" ? err.code : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof err.message === "string"
        ? err.message
        : "Something went wrong. Please try again.";

  const lower = message.toLowerCase();

  if (code === "42501" || lower.includes("only leads")) {
    return "Only leads and admins can perform this action.";
  }
  if (code === "22P02" || lower.includes("invalid input syntax for type uuid")) {
    return "Session not found.";
  }
  if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
    return "Network error. Check your internet connection and try again.";
  }

  return message;
}

export function isCameraPermissionError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const lower = message.toLowerCase();
  return (
    lower.includes("notallowederror") ||
    lower.includes("permission denied") ||
    lower.includes("permission dismissed") ||
    lower.includes("denied")
  );
}

function escapeCsvCell(value: string): string {
  // Neutralize spreadsheet formula injection when opening in Excel/Sheets.
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildAttendanceCsv(rows: SessionAttendeeRow[]): string {
  const header = ["Member ID", "Name", "Domain", "Time Scanned"]
    .map(escapeCsvCell)
    .join(",");

  const body = rows.map((row) =>
    [
      row.profile?.member_code ?? "Unknown",
      row.profile?.full_name ?? "Unknown member",
      row.profile?.domain ? formatDomainLabel(row.profile.domain) : "Not set",
      formatSessionDateTime(row.scanned_at),
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  return [header, ...body].join("\r\n");
}

export function buildAttendanceCsvFilename(
  title: string,
  startsAt: string,
): string {
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const datePart = Number.isNaN(new Date(startsAt).getTime())
    ? "report"
    : new Date(startsAt).toISOString().slice(0, 10);
  return `${slug || "session"}-${datePart}-attendance.csv`;
}
