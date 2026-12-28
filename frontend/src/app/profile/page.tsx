"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  Check,
  Copy,
  FolderOpen,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { MemberQrCard } from "@/components/MemberQrCard";
import {
  Avatar,
  Button,
  Card,
  CardContent,
  DomainBadge,
  PageHeader,
  RoleBadge,
  Skeleton,
  StatCard,
} from "@/components/ui";
import { formatAuthError } from "@/lib/auth-errors";
import { getDomainAccent } from "@/lib/domains";
import { isCore } from "@/lib/roles";
import { getSupabaseClient, type Profile } from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";

const PROFILE_SELECT =
  "id, member_code, full_name, email, domain, role, status, stars, created_at";

interface ProfileStats {
  uploadsCount: number;
  attendedSessions: number;
  totalSessions: number;
}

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
  const {
    configured,
    userId,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<ProfileStats>({
    uploadsCount: 0,
    attendedSessions: 0,
    totalSessions: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!configured || !userId || viewerStatus !== "active") return;

    let active = true;
    const supabase = getSupabaseClient();

    async function load() {
      try {
        const loadedProfile = await fetchProfileWithRetry(userId as string);
        if (!active) return;

        if (!loadedProfile) {
          setError(
            "Your profile is still being set up. Please refresh in a moment.",
          );
          return;
        }

        setProfile(loadedProfile);

        let sessionsQuery = supabase
          .from("sessions")
          .select("id", { count: "exact", head: true });
        if (loadedProfile.domain) {
          sessionsQuery = sessionsQuery.or(
            `domain.is.null,domain.eq."${loadedProfile.domain.replace(/"/g, '\\"')}"`,
          );
        } else {
          sessionsQuery = sessionsQuery.is("domain", null);
        }

        const [uploadsRes, sessionsRes, attendanceRes] = await Promise.all([
          supabase
            .from("uploads")
            .select("id", { count: "exact", head: true })
            .eq("member_id", loadedProfile.id),
          sessionsQuery,
          supabase
            .from("attendance")
            .select("id, sessions(domain)")
            .eq("member_id", loadedProfile.id),
        ]);

        if (!active) return;

        const eligibleAttended = (attendanceRes.data ?? []).filter((row) => {
          const sess = (row as { sessions?: unknown }).sessions;
          const unwrapped = Array.isArray(sess) ? sess[0] : sess;
          const d =
            unwrapped && typeof unwrapped === "object"
              ? ((unwrapped as { domain?: string | null }).domain ?? null)
              : null;
          if (!d) return true;
          return Boolean(loadedProfile.domain) && d === loadedProfile.domain;
        }).length;

        setStats({
          uploadsCount: uploadsRes.count ?? 0,
          attendedSessions: eligibleAttended,
          totalSessions: sessionsRes.count ?? 0,
        });
        setError(null);
      } catch (err) {
        if (active) setError(formatAuthError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    function handleFocus() {
      load();
    }
    window.addEventListener("focus", handleFocus);
    return () => {
      active = false;
      window.removeEventListener("focus", handleFocus);
    };
  }, [configured, userId, viewerStatus, reloadToken]);

  async function handleCopyCode() {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(profile.member_code);
      setCopied(true);
      toast.success("Member ID copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy member ID");
    }
  }

  const isLoading =
    configured &&
    (authLoading || (Boolean(userId) && viewerStatus === "active" && loading));

  const attendancePct =
    stats.totalSessions > 0
      ? Math.round((stats.attendedSessions / stats.totalSessions) * 100)
      : 0;

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      <PageHeader
        italicAccent="Identity"
        title="Member ID Card"
        subtitle="Your official Tamil Computing Club credentials and attendance QR."
      />

      {isLoading && (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]" aria-label="Loading profile">
          <div className="space-y-4">
            <Skeleton className="h-64 rounded-2xl" />
            <div className="grid grid-cols-3 gap-3">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
            </div>
          </div>
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <Card accentColor="#c0392b">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <div className="flex items-center gap-2 text-[#ef8d82]">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-base font-semibold text-text-primary">
                Could not load profile
              </h2>
            </div>
            <p className="text-sm text-text-secondary">{authError ?? error}</p>
            {userId && (
              <Button onClick={handleRetry} variant="secondary" size="sm">
                Try again
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {configured && !isLoading && !authError && !error && profile && (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
          <div className="space-y-5">
            {/* Carved stone Member ID card */}
            <Card
              accentColor={getDomainAccent(profile.domain, isCore(profile.role))}
              elevation={2}
              aria-label="Member ID card"
            >
              <CardContent className="p-6 sm:p-7">
                <div className="flex items-center justify-between gap-3 border-b border-border-stone pb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-text-muted">
                      Tamil Computing Club
                    </p>
                    <p lang="ta" className="font-tamil text-xs text-gold">
                      தமிழ் கணினி மன்றம்
                    </p>
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-text-muted">
                    Member Card
                  </span>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <Avatar
                    name={profile.full_name}
                    domain={profile.domain}
                    role={profile.role}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="break-words text-2xl font-semibold tracking-tight text-text-primary">
                      {profile.full_name}
                    </h2>
                    {profile.email && (
                      <p className="mt-0.5 truncate text-sm text-text-secondary">
                        {profile.email}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <RoleBadge role={profile.role} />
                      <DomainBadge
                        role={profile.role}
                        domain={profile.domain}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-stone bg-bg-app px-4 py-3.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)]">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-widest text-text-muted">
                      Member Code
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-semibold tracking-wider text-gold tabular-nums sm:text-xl">
                      {profile.member_code}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleCopyCode}
                    aria-label="Copy member code"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-teal-text" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Member stats */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatCard
                label="Stars"
                value={profile.stars}
                icon={Star}
                accent="gold"
              />
              <StatCard
                label="Attendance"
                value={`${attendancePct}%`}
                icon={CalendarCheck}
                accent="teal"
                footnote={`${stats.attendedSessions}/${stats.totalSessions} sessions`}
              />
              <StatCard
                label="Uploads"
                value={stats.uploadsCount}
                icon={FolderOpen}
                accent="neutral"
              />
            </div>
          </div>

          <MemberQrCard memberCode={profile.member_code} />
        </div>
      )}
    </AppShell>
  );
}
