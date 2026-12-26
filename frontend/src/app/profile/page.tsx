"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BrandHeader } from "@/components/BrandHeader";
import { ConfigBanner } from "@/components/ConfigBanner";
import { MemberQrCard } from "@/components/MemberQrCard";
import { formatAuthError } from "@/lib/auth-errors";
import { formatDomainLabel } from "@/lib/domains";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  type Profile,
} from "@/lib/supabase";

const PROFILE_SELECT =
  "id, member_code, full_name, email, domain, role, stars, created_at";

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
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!configured) return;

    let active = true;
    const supabase = getSupabaseClient();

    async function load() {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) {
          throw sessionError;
        }

        if (!data.session) {
          if (active) router.replace("/login");
          return;
        }

        const loadedProfile = await fetchProfileWithRetry(data.session.user.id);
        if (!active) return;

        if (!loadedProfile) {
          setError(
            "Your profile is still being set up. Please refresh in a moment or confirm that docs/schema.sql has been run in Supabase.",
          );
        } else {
          setProfile(loadedProfile);
        }
      } catch (err) {
        if (active) setError(formatAuthError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session && active) {
        router.replace("/login");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [configured, router]);

  async function handleLogout() {
    if (!configured) return;
    setLoggingOut(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        setError(formatAuthError(signOutError));
        setLoggingOut(false);
        return;
      }
      router.replace("/login");
    } catch (err) {
      setError(formatAuthError(err));
      setLoggingOut(false);
    }
  }

  return (
    <main className="min-h-dvh flex-1 px-4 py-6 sm:py-10">
      <div className="mx-auto w-full max-w-md space-y-5">
        <header className="flex items-center justify-between gap-4 border-b border-stone-border/80 pb-4">
          <BrandHeader compact />
          {configured && (
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut || loading}
              className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-stone-border bg-stone-surface px-3.5 text-sm font-medium text-stone-text transition hover:border-vermilion/70 hover:bg-vermilion/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loggingOut ? "Logging out..." : "Log out"}
            </button>
          )}
        </header>

        {!configured && <ConfigBanner />}

        {configured && loading && (
          <div className="space-y-5" aria-label="Loading profile">
            <div className="h-44 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
            <div className="h-80 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          </div>
        )}

        {configured && !loading && error && (
          <div
            role="alert"
            className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
          >
            <p className="font-semibold text-gold">Could not load profile</p>
            <p className="mt-1 leading-relaxed text-stone-text/90">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-sm font-medium text-stone-text transition hover:bg-vermilion-hover"
            >
              Try again
            </button>
          </div>
        )}

        {configured && !loading && profile && (
          <>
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

                <span className="inline-flex shrink-0 items-center rounded-full border border-teal/60 bg-teal/20 px-3 py-1 text-xs font-medium text-stone-text">
                  {formatDomainLabel(profile.domain)}
                </span>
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
                    <svg
                      viewBox="0 0 24 24"
                      className="h-4 w-4 shrink-0 text-gold"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M12 2.25l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.14l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.25Z" />
                    </svg>
                    <span className="tabular-nums">{profile.stars}</span>
                  </p>
                </div>
              </div>
            </section>

            <MemberQrCard memberCode={profile.member_code} />
          </>
        )}
      </div>
    </main>
  );
}
