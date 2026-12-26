export const UPLOADS_BUCKET = "uploads";
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (matches storage bucket limit)
export const SIGNED_URL_EXPIRES_SECONDS = 60;

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

const ALLOWED_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png"]);

export function validateUploadFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mimeAllowed = (ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(
    file.type,
  );
  const extAllowed = ALLOWED_EXTENSIONS.has(ext);

  if (!mimeAllowed && !extAllowed) {
    return "Only PDF, JPG, and PNG files are allowed.";
  }

  if (file.type && !mimeAllowed) {
    return "Only PDF, JPG, and PNG files are allowed.";
  }

  if (file.size === 0) {
    return "The selected file is empty.";
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return "File is too large. Maximum allowed size is 5 MB.";
  }

  return null;
}

export function validateLinkUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return "Please enter a link URL.";
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "Link URL must start with https:// or http://.";
    }
    return null;
  } catch {
    return "Please enter a valid URL (for example, https://github.com/your/repo).";
  }
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function sanitizeFileName(fileName: string): string {
  const cleaned = fileName
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "upload";
}

export function buildUploadFilePath(userId: string, fileName: string): string {
  return `${userId}/${Date.now()}-${sanitizeFileName(fileName)}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatUploadDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

interface SupabaseLikeError {
  code?: string;
  message?: string;
  statusCode?: string | number;
}

export function formatUploadError(error: unknown): string {
  const err = (error ?? {}) as SupabaseLikeError;
  const code = typeof err.code === "string" ? err.code : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof err.message === "string"
        ? err.message
        : "Something went wrong. Please try again.";

  if (code === "23505" || message.toLowerCase().includes("duplicate key")) {
    return "You already uploaded this file";
  }

  if (code === "42501" || message.toLowerCase().includes("row-level security")) {
    return "You do not have permission to perform this action.";
  }

  const lower = message.toLowerCase();
  if (lower.includes("maximum allowed size") || lower.includes("payload too large")) {
    return "File is too large. Maximum allowed size is 5 MB.";
  }
  if (lower.includes("mime type") || lower.includes("not supported")) {
    return "Only PDF, JPG, and PNG files are allowed.";
  }
  if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
    return "Network error. Check your internet connection and try again.";
  }

  return message;
}
