"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  Check,
  Copy,
  Download,
  FolderOpen,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { BrandLogo } from "@/components/BrandLogo";
import { MemberQrCard } from "@/components/MemberQrCard";
import {
  Avatar,
  Button,
  Card,
  CardContent,
  DomainBadge,
  PageHeader,
  ProgressBar,
  RoleBadge,
  Skeleton,
  StatTile,
  TierBadge,
} from "@/components/ui";
import { formatAuthError } from "@/lib/auth-errors";
import { getDomainAccent, getDomainOnSolidInk } from "@/lib/domains";
import { getStarTier } from "@/lib/gamification";
import { downloadMemberIdCardPng } from "@/lib/id-card-png";
import { formatRoleLabel, isCore } from "@/lib/roles";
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

    if (error) throw error;
    if (data) return data as Profile;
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
  const [downloadingCard, setDownloadingCard] = useState(false);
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
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
    };
  }, [configured, userId, viewerStatus, reloadToken]);

  async function handleCopyCode() {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(profile.member_code);
      setCopied(true);
      toast.success("Member ID copied!");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy member ID");
    }
  }

  async function handleDownloadIdCard() {
    if (!profile) return;
    setDownloadingCard(true);
    try {
      const core = isCore(profile.role);
      const bandColor = getDomainAccent(profile.domain, core);
      const bandInk = getDomainOnSolidInk(profile.domain, core);
      const tier = getStarTier(profile.stars);
      await downloadMemberIdCardPng({
        memberCode: profile.member_code,
        fullName: profile.full_name,
        roleLabel: formatRoleLabel(profile.role),
        teamLabel: core ? "Core Team" : profile.domain ?? "Unassigned",
        tierLabel: tier.label,
        stars: profile.stars,
        bandColorCss: bandColor,
        bandInk,
      });
      toast.success("Member ID card PNG downloaded!");
    } catch {
      toast.error("Could not export the ID card PNG. Please try again.");
    } finally {
      setDownloadingCard(false);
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
        italicAccent="Digital Pass"
        title="Member ID Card"
        subtitle="Your official Tamil Computing Club badge and attendance QR."
      />

      {isLoading && (
        <div
          className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"
          aria-label="Loading profile"
        >
          <div className="space-y-4">
            <Skeleton className="h-72 rounded-[20px]" />
            <div className="grid grid-cols-3 gap-3">
              <Skeleton className="h-28 rounded-[20px]" />
              <Skeleton className="h-28 rounded-[20px]" />
              <Skeleton className="h-28 rounded-[20px]" />
            </div>
          </div>
          <Skeleton className="h-96 rounded-[20px]" />
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <Card accentColor="var(--danger)">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <div className="flex items-center gap-2 text-danger-text">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h2 className="font-heading text-base font-bold text-text-primary">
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

      {configured && !isLoading && !authError && !error && profile && (() => {
        const core = isCore(profile.role);
        const bandColor = getDomainAccent(profile.domain, core);
        const bandInk = getDomainOnSolidInk(profile.domain, core);
        const tier = getStarTier(profile.stars);

        return (
          <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr] lg:items-start">
            <div className="space-y-5">
              {/* Colourful Member ID Card with bold domain colour band */}
              <Card elevation={2} className="overflow-hidden" aria-label="Member ID card">
                <div
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                  style={{ backgroundColor: bandColor, color: bandInk }}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <BrandLogo size={56} variant="light" />
                    <div className="min-w-0">
                      <p className="font-heading text-[11px] font-bold uppercase tracking-[0.16em] opacity-90">
                        Tamil Computing Club
                      </p>
                      <p lang="ta" className="font-tamil text-sm font-bold">
                        தமிழ் கணினி மன்றம்
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold uppercase tracking-wider opacity-90">
                    Member Pass
                  </span>
                </div>

                <CardContent className="p-6 sm:p-7 space-y-6">
                  <div className="flex flex-wrap items-center gap-4">
                    <Avatar
                      name={profile.full_name}
                      domain={profile.domain}
                      role={profile.role}
                      size="xl"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="break-words font-heading text-2xl font-extrabold tracking-tight text-text-primary">
                        {profile.full_name}
                      </h2>
                      {profile.email && (
                        <p className="mt-0.5 truncate text-sm text-text-secondary">
                          {profile.email}
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <TierBadge stars={profile.stars} />
                        <RoleBadge role={profile.role} />
                        <DomainBadge
                          role={profile.role}
                          domain={profile.domain}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Tier progress */}
                  <div className="space-y-2 rounded-[16px] border-2 border-border-stone bg-surface-2 p-4">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-text-primary">
                        {tier.nextLabel
                          ? `${tier.label} → ${tier.nextLabel}`
                          : "Platinum (max tier)"}
                      </span>
                      <span className="text-gold-text tabular-nums">
                        {tier.nextStars
                          ? `${profile.stars} / ${tier.nextStars} stars`
                          : `${profile.stars} stars`}
                      </span>
                    </div>
                    <ProgressBar
                      value={tier.progressPercent}
                      label="Tier progress"
                      accentColor="var(--gold)"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border-2 border-border-stone bg-bg-app px-4 py-3.5">
                    <div>
                      <p className="font-heading text-[11px] font-bold uppercase tracking-widest text-text-muted">
                        Member ID
                      </p>
                      <p className="mt-0.5 font-mono text-lg font-extrabold tracking-wider text-text-primary tabular-nums sm:text-xl">
                        {profile.member_code}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleCopyCode}
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-mint-ink" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copy ID
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={handleDownloadIdCard}
                        loading={downloadingCard}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Download ID card PNG
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <StatTile
                  label="Stars"
                  value={profile.stars}
                  icon={Star}
                  color="gold"
                />
                <StatTile
                  label="Attendance"
                  value={attendancePct}
                  suffix="%"
                  icon={CalendarCheck}
                  color="mint"
                  footnote={`${stats.attendedSessions}/${stats.totalSessions} sessions`}
                />
                <StatTile
                  label="Uploads"
                  value={stats.uploadsCount}
                  icon={FolderOpen}
                  color="violet"
                />
              </div>
            </div>

            <MemberQrCard memberCode={profile.member_code} />
          </div>
        );
      })()}
    </AppShell>
  );
}
