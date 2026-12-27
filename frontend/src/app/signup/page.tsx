"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandHeader } from "@/components/BrandHeader";
import { ConfigBanner } from "@/components/ConfigBanner";
import { PasswordInput } from "@/components/PasswordInput";
import { formatAuthError } from "@/lib/auth-errors";
import { DOMAIN_OPTIONS, type DomainValue } from "@/lib/domains";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export default function SignupPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [domain, setDomain] = useState<DomainValue>(DOMAIN_OPTIONS[0].value);
  const [password, setPassword] = useState("");
  const [checkingSession, setCheckingSession] = useState(configured);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null,
  );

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

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setError("Please enter your full name.");
      return;
    }
    if (!trimmedEmail) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            full_name: trimmedName,
            domain,
          },
        },
      });

      if (signUpError) {
        setError(formatAuthError(signUpError));
        return;
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setError(
          "An account with this email may already exist. Try logging in instead.",
        );
        return;
      }

      if (data.session) {
        router.replace("/profile");
      } else {
        setConfirmationEmail(trimmedEmail);
      }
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
          {confirmationEmail ? (
            <div className="space-y-4 text-center">
              <div
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-teal/60 bg-teal/20 text-gold"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </div>
              <h1 className="text-xl font-semibold text-stone-text">
                Check your email to confirm
              </h1>
              <p className="text-sm leading-relaxed text-stone-muted">
                We sent a confirmation link to{" "}
                <span className="font-medium text-stone-text">
                  {confirmationEmail}
                </span>
                . Open it to activate your account, then return here to log in
                and view your member ID.
              </p>
              <Link
                href="/login"
                className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
              >
                Go to log in
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-xl font-semibold text-stone-text">
                  Create your member account
                </h1>
                <p className="mt-1 text-sm text-stone-muted">
                  Your unique TCC member ID and QR code are created automatically.
                </p>
              </div>

              {checkingSession ? (
                <div className="space-y-4 py-4" aria-label="Checking session">
                  <div className="h-11 w-full animate-pulse rounded-lg bg-stone-surface-elevated" />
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
                      htmlFor="signup-name"
                      className="block text-sm font-medium text-stone-text"
                    >
                      Full name
                    </label>
                    <input
                      id="signup-name"
                      name="full_name"
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="e.g. Aravind Kumar"
                      disabled={submitting || !configured}
                      className="w-full min-h-11 rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text placeholder:text-stone-muted/70 transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="signup-email"
                      className="block text-sm font-medium text-stone-text"
                    >
                      Email
                    </label>
                    <input
                      id="signup-email"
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
                      htmlFor="signup-domain"
                      className="block text-sm font-medium text-stone-text"
                    >
                      Domain
                    </label>
                    <select
                      id="signup-domain"
                      name="domain"
                      value={domain}
                      onChange={(event) =>
                        setDomain(event.target.value as DomainValue)
                      }
                      disabled={submitting || !configured}
                      className="w-full min-h-11 rounded-lg border border-stone-border bg-stone-bg px-3.5 text-sm text-stone-text transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {DOMAIN_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="signup-password"
                      className="block text-sm font-medium text-stone-text"
                    >
                      Password
                    </label>
                    <PasswordInput
                      id="signup-password"
                      name="password"
                      value={password}
                      onChange={setPassword}
                      autoComplete="new-password"
                      minLength={6}
                      placeholder="At least 6 characters"
                      disabled={submitting || !configured}
                    />
                    <p className="text-xs text-stone-muted">
                      Must be at least 6 characters.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !configured}
                    className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? "Creating account..." : "Sign up"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        {!confirmationEmail && (
          <p className="text-center text-sm text-stone-muted">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-gold underline-offset-4 transition hover:underline"
            >
              Log in
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
