"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { ConfigBanner } from "@/components/ConfigBanner";
import { PasswordInput } from "@/components/PasswordInput";
import { Button, Card, CardContent, Input, Skeleton } from "@/components/ui";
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
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  useEffect(() => {
    if (!configured) return;

    let active = true;
    const supabase = getSupabaseClient();

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        if (data.session) {
          router.replace("/");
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
    setFieldErrors({});

    if (!configured) {
      setError("Supabase environment variables are missing.");
      return;
    }

    const trimmedEmail = email.trim();
    const nextErrors: { email?: string; password?: string } = {};

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!password) {
      nextErrors.password = "Enter your password.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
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

      router.replace("/");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      footer={
        <>
          New to TCC?{" "}
          <Link
            href="/signup"
            className="font-medium text-gold underline-offset-4 transition hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      {!configured && <ConfigBanner />}

      <Card accentColor="var(--gold)" elevation={2}>
        <CardContent className="p-6 sm:p-8">
          <div className="mb-6 space-y-1">
            <p className="font-display text-base italic text-gold">
              Welcome back
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
              Sign in to TCC Portal
            </h1>
            <p className="text-sm text-text-secondary">
              Access your dashboard, member ID, uploads, and tasks.
            </p>
          </div>

          {checkingSession ? (
            <div className="space-y-4 py-2" aria-label="Checking session">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-sm text-danger-text"
                >
                  {error}
                </div>
              )}

              <Input
                id="login-email"
                name="email"
                type="email"
                label="Email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                error={fieldErrors.email}
                placeholder="you@example.com"
                disabled={submitting || !configured}
              />

              <PasswordInput
                id="login-password"
                name="password"
                value={password}
                onChange={(value) => {
                  setPassword(value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: undefined,
                    }));
                  }
                }}
                error={fieldErrors.password}
                autoComplete="current-password"
                disabled={submitting || !configured}
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                disabled={!configured}
                className="mt-2 w-full"
              >
                {submitting ? "Signing in..." : "Log in"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </AuthSplitLayout>
  );
}
