"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { MemberQrCard } from "@/components/MemberQrCard";
import { StarIcon } from "@/components/StarIcon";
import { formatAuthError } from "@/lib/auth-errors";
import { formatDomainLabel } from "@/lib/domains";
import { formatRoleLabel, getRoleBadgeClasses } from "@/lib/roles";
import { getSupabaseClient, type Profile } from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";

const PROFILE_SELECT =
  "id, member_code, full_name, email, domain, role, status, stars, created_at";

async function fetchProfileWithRetry(userId: string): Promise<Profile | null> {
  const supabase = getSupabaseClient();
  const delays = [0, 400, 800];

  for (const delay of delays) {
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    const { data, error } = await supabase
      .from("profiles")
      .select(PROFILE_SELECT)
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (data) {
      return data as Profile;
    }
  }

  return null;
}

export default function ProfilePage() {
  const viewer = useViewer();
  const { configured, userId, loading: authLoading, error: authError } = viewer;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reloadToken, setReloadToken] = useState(0);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!configured || !userId) return;

    let active = true;

    async function load() {
      try {
        const loadedProfile = await fetchProfileWithRetry(userId as string);
        if (!active) return;
        if (!loadedProfile) {
          setError(
            "Your profile is still being set up. Please refresh in a moment or confirm that docs/schema.sql has been run in Supabase.",
          );
        } else {
          setProfile(loadedProfile);
          setError(null);
        }
      } catch (err) {
        if (active) setError(formatAuthError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    // Refresh silently when returning to this tab so star count stays current.
    function handleFocus() {
      load();
    }
    window.addEventListener("focus", handleFocus);
    return () => {
      active = false;
      window.removeEventListener("focus", handleFocus);
    };
  }, [configured, userId, reloadToken]);

  const isLoading = configured && (authLoading || (Boolean(userId) && loading));

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      {isLoading && (
        <div
          className="grid gap-5 sm:grid-cols-2"
          aria-label="Loading profile"
        >
          <div className="h-48 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <div
          role="alert"
          className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
        >
          <p className="font-semibold text-gold">Could not load profile</p>
          <p className="mt-1 leading-relaxed text-stone-text/90">
            {authError ?? error}
          </p>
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

      {configured && !isLoading && !authError && !error && profile && (
        <div className="grid gap-5 sm:grid-cols-2 sm:items-start">
          <section
            aria-label="Member profile"
            className="rounded-2xl border border-stone-border bg-stone-surface p-5 shadow-lg shadow-black/25"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-stone-muted">
                  Member Profile
                </p>
                <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight text-stone-text">
                  {profile.full_name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <span
                  className={`inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-medium ${getRoleBadgeClasses(
                    profile.role,
                  )}`}
                >
                  {formatRoleLabel(profile.role)}
                </span>
                <span className="inline-flex shrink-0 items-center rounded-full border border-teal/60 bg-teal/20 px-3 py-1 text-xs font-medium text-stone-text">
                  {formatDomainLabel(profile.domain, "No team")}
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-stone-border bg-stone-bg p-3.5">
                <p className="text-xs text-stone-muted">Member ID</p>
                <p className="mt-1 break-all font-mono text-sm font-semibold text-gold sm:text-base">
                  {profile.member_code}
                </p>
              </div>

              <div className="rounded-xl border border-stone-border bg-stone-bg p-3.5">
                <p className="text-xs text-stone-muted">Stars</p>
                <p className="mt-1 flex items-center gap-1.5 text-base font-semibold text-stone-text">
                  <StarIcon className="h-4 w-4 shrink-0 text-gold" />
                  <span className="tabular-nums">{profile.stars}</span>
                </p>
              </div>
            </div>
          </section>

          <MemberQrCard memberCode={profile.member_code} />
        </div>
      )}
    </AppShell>
  );
}
