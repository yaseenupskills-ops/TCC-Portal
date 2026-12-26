"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandHeader } from "@/components/BrandHeader";
import { ConfigBanner } from "@/components/ConfigBanner";
import { PasswordInput } from "@/components/PasswordInput";
import { formatAuthError } from "@/lib/auth-errors";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checkingSession, setCheckingSession] = useState(configured);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;

    let active = true;
    const supabase = getSupabaseClient();

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        if (data.session) {
          router.replace("/profile");
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [configured, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!configured) {
      setError("Supabase environment variables are missing.");
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInError) {
        setError(formatAuthError(signInError));
        return;
      }

      router.replace("/profile");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <BrandHeader />

        {!configured && <ConfigBanner />}

        <div className="rounded-2xl border border-stone-border bg-stone-surface p-6 shadow-xl shadow-black/30 sm:p-7">
          <div className="mb-6">
            <h1 className="text-xl font-semibold text-stone-text">Welcome back</h1>
            <p className="mt-1 text-sm text-stone-muted">
              Sign in to view your TCC member ID, stars, and attendance QR code.
            </p>
          </div>

          {checkingSession ? (
            <div className="space-y-4 py-4" aria-label="Checking session">
              <div className="h-11 w-full animate-pulse rounded-lg bg-stone-surface-elevated" />
              <div className="h-11 w-full animate-pulse rounded-lg bg-stone-surface-elevated" />
              <div className="h-11 w-full animate-pulse rounded-lg bg-stone-surface-elevated" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-vermilion/60 bg-vermilion/15 px-3.5 py-2.5 text-sm text-stone-text"
                >
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-stone-text"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  disabled={submitting || !configured}
                  className="w-full min-h-11 rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text placeholder:text-stone-muted/70 transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-stone-text"
                >
                  Password
                </label>
                <PasswordInput
                  id="login-password"
                  name="password"
                  value={password}
                  onChange={setPassword}
                  autoComplete="current-password"
                  disabled={submitting || !configured}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !configured}
                className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Signing in..." : "Log in"}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-sm text-stone-muted">
          New to TCC?{" "}
          <Link
            href="/signup"
            className="font-medium text-gold underline-offset-4 transition hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
