import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type MemberRole = "member" | "lead" | "admin";

export type UploadKind = "certificate" | "work";

export type MarkAttendanceResult =
  | "marked"
  | "already_marked"
  | "session_closed"
  | "session_not_found"
  | "member_not_found";

export interface Profile {
  id: string;
  member_code: string;
  full_name: string;
  email: string | null;
  domain: string | null;
  role: MemberRole;
  stars: number;
  created_at: string;
}

export interface UploadItem {
  id: string;
  kind: UploadKind;
  title: string;
  description: string | null;
  domain: string | null;
  file_path: string | null;
  link_url: string | null;
  stars_awarded: number;
  created_at: string;
}

export interface LeaderboardEntry {
  id: string;
  member_code: string;
  full_name: string;
  domain: string | null;
  stars: number;
}

export interface SessionItem {
  id: string;
  title: string;
  starts_at: string;
  is_open: boolean;
  created_by: string | null;
}

export interface AttendanceProfileSnippet {
  id?: string;
  member_code: string;
  full_name: string;
  domain: string | null;
}

export interface SessionAttendeeRow {
  id: string;
  scanned_at: string;
  profile: AttendanceProfileSnippet | null;
}

export interface MemberAttendanceRow {
  id: string;
  session_id: string;
  scanned_at: string;
  session: {
    id: string;
    title: string;
    starts_at: string;
  } | null;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

/**
 * Returns a lazy client-side Supabase instance.
 * Initialization is deferred so `next build` succeeds when `.env.local` is absent.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase is not configured. Copy frontend/.env.example to frontend/.env.local and set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return cachedClient;
}
