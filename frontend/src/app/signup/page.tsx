"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { ConfigBanner } from "@/components/ConfigBanner";
import { PasswordInput } from "@/components/PasswordInput";
import {
  Button,
  Card,
  CardContent,
  Input,
  Select,
  Skeleton,
} from "@/components/ui";
import { formatAuthError } from "@/lib/auth-errors";
import { DOMAIN_OPTIONS, getDomainSlug, type DomainValue } from "@/lib/domains";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

interface FieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
}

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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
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

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const nextErrors: FieldErrors = {};

    if (!trimmedName) {
      nextErrors.fullName = "Enter your full name.";
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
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
        router.replace("/");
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
    <AuthSplitLayout
      panelColor="violet"
      footer={
        !confirmationEmail ? (
          <>
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-gold underline-offset-4 transition hover:underline"
            >
              Log in
            </Link>
          </>
        ) : undefined
      }
    >
      {!configured && <ConfigBanner />}

      <Card accentColor={confirmationEmail ? "var(--teal)" : "var(--gold)"} elevation={2}>
        <CardContent className="p-6 sm:p-8">
          {confirmationEmail ? (
            <div className="space-y-4 text-center">
              <div
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-teal/50 bg-teal/15 text-teal-text"
                aria-hidden="true"
              >
                <MailCheck className="h-5 w-5" />
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
                Check your email
              </h1>
              <p className="text-sm leading-relaxed text-text-secondary">
                We sent a confirmation link to{" "}
                <span className="font-medium text-text-primary">
                  {confirmationEmail}
                </span>
                . Open it to activate your account, then return here to sign in.
              </p>
              <Button asChild variant="primary" size="lg" className="mt-2 w-full">
                <Link href="/login">Go to log in</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="mb-6 space-y-1">
                <p className="font-display text-base italic text-gold">
                  Join the club
                </p>
                <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
                  Create your account
                </h1>
                <p className="text-sm text-text-secondary">
                  Choose your team to receive your TCC member ID.
                </p>
              </div>

              {checkingSession ? (
                <div className="space-y-4 py-2" aria-label="Checking session">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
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
                    id="signup-name"
                    name="full_name"
                    type="text"
                    label="Full name"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(event) => {
                      setFullName(event.target.value);
                      if (fieldErrors.fullName) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          fullName: undefined,
                        }));
                      }
                    }}
                    error={fieldErrors.fullName}
                    placeholder="e.g. Aravind Kumar"
                    disabled={submitting || !configured}
                  />

                  <Input
                    id="signup-email"
                    name="email"
                    type="email"
                    label="Email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          email: undefined,
                        }));
                      }
                    }}
                    error={fieldErrors.email}
                    placeholder="you@example.com"
                    disabled={submitting || !configured}
                  />

                  <Select
                    id="signup-domain"
                    name="domain"
                    label="Team"
                    required
                    value={domain}
                    onChange={(event) =>
                      setDomain(event.target.value as DomainValue)
                    }
                    disabled={submitting || !configured}
                  >
                    {DOMAIN_OPTIONS.map((option) => (
                      <option
                        key={getDomainSlug(option.value)}
                        value={option.value}
                      >
                        {option.label}
                      </option>
                    ))}
                  </Select>

                  <PasswordInput
                    id="signup-password"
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
                    hint="At least 6 characters."
                    autoComplete="new-password"
                    minLength={6}
                    placeholder="Create a password"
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
                    {submitting ? "Creating account..." : "Sign up"}
                  </Button>
                </form>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </AuthSplitLayout>
  );
}
