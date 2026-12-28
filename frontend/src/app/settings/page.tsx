"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, KeyRound, Palette, User } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { PasswordInput } from "@/components/PasswordInput";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DomainBadge,
  Input,
  PageHeader,
  ProgressBar,
  RoleBadge,
  Skeleton,
} from "@/components/ui";
import {
  evaluatePasswordStrength,
  formatAuthError,
  formatPasswordChangeError,
} from "@/lib/auth-errors";
import { getSupabaseClient, type Profile } from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";

export default function SettingsPage() {
  const viewer = useViewer();
  const {
    configured,
    userId,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
    refresh: refreshViewer,
  } = viewer;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [authEmail, setAuthEmail] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Profile form state
  const [fullName, setFullName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});
  const [savingPassword, setSavingPassword] = useState(false);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!configured || !userId || viewerStatus !== "active") return;

    let active = true;
    const supabase = getSupabaseClient();

    async function load() {
      try {
        const [profileRes, userRes] = await Promise.all([
          supabase
            .from("profiles")
            .select(
              "id, member_code, full_name, email, domain, role, status, stars, created_at",
            )
            .eq("id", userId)
            .maybeSingle(),
          supabase.auth.getUser(),
        ]);

        if (!active) return;

        if (profileRes.error) throw profileRes.error;
        if (!profileRes.data) {
          setLoadError("Could not load your profile.");
          return;
        }

        const loaded = profileRes.data as Profile;
        setProfile(loaded);
        setFullName(loaded.full_name);
        setAuthEmail(userRes.data.user?.email ?? loaded.email ?? "");
        setLoadError(null);
      } catch (err) {
        if (active) setLoadError(formatAuthError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [configured, userId, viewerStatus, reloadToken]);

  async function handleSaveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameError(null);

    if (!userId || !profile) return;
    const trimmed = fullName.trim();
    if (!trimmed) {
      setNameError("Full name cannot be empty.");
      return;
    }

    if (trimmed === profile.full_name) {
      toast.info("No changes to save.");
      return;
    }

    setSavingName(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: trimmed })
        .eq("id", userId);

      if (error) throw error;

      setProfile({ ...profile, full_name: trimmed });
      setFullName(trimmed);
      refreshViewer();
      toast.success("Profile name updated.");
    } catch (err) {
      setNameError(formatAuthError(err));
    } finally {
      setSavingName(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordFieldErrors({});

    const nextFieldErrors: {
      current?: string;
      next?: string;
      confirm?: string;
    } = {};

    if (!currentPassword) {
      nextFieldErrors.current = "Enter your current password.";
    }
    if (newPassword.length < 8) {
      nextFieldErrors.next = "New password must be at least 8 characters.";
    }
    if (confirmPassword !== newPassword) {
      nextFieldErrors.confirm = "The two new passwords do not match.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setPasswordFieldErrors(nextFieldErrors);
      return;
    }

    if (!authEmail) {
      setPasswordError("Could not verify your email address.");
      return;
    }

    setSavingPassword(true);
    const supabase = getSupabaseClient();

    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password: currentPassword,
      });

      if (verifyError) {
        const lower = verifyError.message.toLowerCase();
        if (lower.includes("invalid login credentials")) {
          setPasswordError("Current password is incorrect");
        } else {
          setPasswordError(formatPasswordChangeError(verifyError));
        }
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setPasswordError(formatPasswordChangeError(updateError));
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated successfully.");
    } catch (err) {
      setPasswordError(formatPasswordChangeError(err));
    } finally {
      setSavingPassword(false);
    }
  }

  const strength = evaluatePasswordStrength(newPassword);
  const strengthColor =
    strength.label === "Strong"
      ? "var(--success)"
      : strength.label === "Fair"
        ? "var(--warning)"
        : "var(--danger)";

  const isLoading =
    configured &&
    (authLoading || (Boolean(userId) && viewerStatus === "active" && loading));

  return (
    <AppShell viewer={viewer} disableLogout={authLoading}>
      <PageHeader
        italicAccent="Account"
        title="Settings"
        subtitle="Manage your profile details, password, and appearance."
      />

      {isLoading && (
        <div className="space-y-5" aria-label="Loading settings">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      )}

      {configured && !authLoading && (authError || loadError) && (
        <Card accentColor="var(--danger)">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <div className="flex items-center gap-2 text-danger-text">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-base font-semibold text-text-primary">
                Could not load settings
              </h2>
            </div>
            <p className="text-sm text-text-secondary">
              {authError ?? loadError}
            </p>
            {userId && (
              <Button onClick={handleRetry} variant="secondary" size="sm">
                Try again
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {configured && !isLoading && !authError && !loadError && profile && (
        <div className="max-w-2xl space-y-6">
          {/* Profile section */}
          <Card>
            <CardHeader className="flex-row items-start gap-3">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-stone-strong bg-surface-2 text-text-secondary"
                aria-hidden="true"
              >
                <User className="h-4 w-4" />
              </span>
              <div>
                <CardTitle>Profile</CardTitle>
                <CardDescription>
                  Update how your name appears across the portal.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-3 rounded-xl border border-border-stone bg-surface-2 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-text-muted">Email</p>
                  <p className="mt-0.5 break-all text-sm font-medium text-text-primary">
                    {authEmail || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Member ID</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-gold-text tabular-nums">
                    {profile.member_code}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Role</p>
                  <div className="mt-1">
                    <RoleBadge role={profile.role} />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Team</p>
                  <div className="mt-1">
                    <DomainBadge role={profile.role} domain={profile.domain} />
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveName} className="space-y-4" noValidate>
                <Input
                  id="settings-full-name"
                  label="Full name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    if (nameError) setNameError(null);
                  }}
                  error={nameError ?? undefined}
                  disabled={savingName}
                />
                <Button type="submit" variant="primary" loading={savingName}>
                  {savingName ? "Saving..." : "Save name"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Change password section */}
          <Card>
            <CardHeader className="flex-row items-start gap-3">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-stone-strong bg-surface-2 text-text-secondary"
                aria-hidden="true"
              >
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <CardTitle>Change password</CardTitle>
                <CardDescription>
                  Verify your current password before choosing a new one.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleChangePassword}
                className="space-y-4"
                noValidate
              >
                {passwordError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-danger-border bg-danger-soft px-3.5 py-2.5 text-sm text-danger-text"
                  >
                    {passwordError}
                  </div>
                )}

                <PasswordInput
                  id="settings-current-password"
                  name="current_password"
                  label="Current password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(value) => {
                    setCurrentPassword(value);
                    if (passwordFieldErrors.current) {
                      setPasswordFieldErrors((prev) => ({
                        ...prev,
                        current: undefined,
                      }));
                    }
                    if (passwordError) setPasswordError(null);
                  }}
                  error={passwordFieldErrors.current}
                  disabled={savingPassword}
                />

                <div className="space-y-2">
                  <PasswordInput
                    id="settings-new-password"
                    name="new_password"
                    label="New password"
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    minLength={8}
                    value={newPassword}
                    onChange={(value) => {
                      setNewPassword(value);
                      if (passwordFieldErrors.next) {
                        setPasswordFieldErrors((prev) => ({
                          ...prev,
                          next: undefined,
                        }));
                      }
                      if (passwordError) setPasswordError(null);
                    }}
                    error={passwordFieldErrors.next}
                    disabled={savingPassword}
                  />

                  {newPassword && (
                    <div className="space-y-1.5 px-0.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-text-muted">Strength</span>
                        <span
                          className={
                            strength.label === "Strong"
                              ? "font-medium text-success-text"
                              : strength.label === "Fair"
                                ? "font-medium text-warning-text"
                                : "font-medium text-danger-text"
                          }
                        >
                          {strength.label}
                        </span>
                      </div>
                      <ProgressBar
                        value={strength.score}
                        label="Password strength"
                        accentColor={strengthColor}
                      />
                      <p className="text-xs text-text-muted">{strength.hint}</p>
                    </div>
                  )}
                </div>

                <PasswordInput
                  id="settings-confirm-password"
                  name="confirm_password"
                  label="Confirm new password"
                  placeholder="Re-enter your new password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(value) => {
                    setConfirmPassword(value);
                    if (passwordFieldErrors.confirm) {
                      setPasswordFieldErrors((prev) => ({
                        ...prev,
                        confirm: undefined,
                      }));
                    }
                    if (passwordError) setPasswordError(null);
                  }}
                  error={passwordFieldErrors.confirm}
                  disabled={savingPassword}
                />

                <Button
                  type="submit"
                  variant="primary"
                  loading={savingPassword}
                >
                  {savingPassword ? "Updating password..." : "Update password"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Appearance section */}
          <Card>
            <CardHeader className="flex-row items-start gap-3">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-stone-strong bg-surface-2 text-text-secondary"
                aria-hidden="true"
              >
                <Palette className="h-4 w-4" />
              </span>
              <div>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>
                  Choose how TCC Portal looks on this device.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="max-w-sm">
                <ThemeToggle />
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
