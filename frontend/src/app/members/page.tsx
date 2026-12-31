"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { AppShell } from "@/components/AppShell";
import { TeamBadge } from "@/components/TeamBadge";
import { Toast, type ToastMessage } from "@/components/Toast";
import { DOMAINS, getDomainSlug, type DomainName } from "@/lib/domains";
import {
  formatRoleLabel,
  getAssignableRoles,
  getRoleBadgeClasses,
  isCore as checkIsCore,
  type ClubRole,
} from "@/lib/roles";
import { getSupabaseClient, type Profile } from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";

type MembersTab = "pending" | "members";

function getErrorText(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  return "Action failed. Please try again.";
}

export default function MembersPage() {
  const viewer = useViewer();
  const {
    configured,
    userId,
    role: viewerRole,
    domain: viewerDomain,
    isCore,
    isManager,
    canRemove,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [tab, setTab] = useState<MembersTab>("pending");
  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [showRemoved, setShowRemoved] = useState(false);

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveMember, setConfirmRemoveMember] = useState<Profile | null>(
    null,
  );
  const [confirmMakeCoLead, setConfirmMakeCoLead] = useState<Profile | null>(
    null,
  );
  const [confirmRemoveCoLead, setConfirmRemoveCoLead] =
    useState<Profile | null>(null);
  const [roleEditorMember, setRoleEditorMember] = useState<Profile | null>(null);
  const [selectedRole, setSelectedRole] = useState<ClubRole>("member");
  const [selectedRoleDomain, setSelectedRoleDomain] = useState<DomainName>(
    DOMAINS[0],
  );
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (tone: ToastMessage["tone"], message: string) => {
      setToast({ id: Date.now(), tone, message });
    },
    [],
  );

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  const assignableRoles = useMemo(
    () => getAssignableRoles(viewerRole),
    [viewerRole],
  );
  const isTeamLead = viewerRole === "lead" && !isCore;

  useEffect(() => {
    if (
      !configured ||
      !userId ||
      viewerStatus !== "active" ||
      !isManager
    ) {
      return;
    }

    let active = true;
    const supabase = getSupabaseClient();

    let query = supabase
      .from("profiles")
      .select(
        "id, member_code, full_name, email, domain, role, status, stars, created_at",
      )
      .order("full_name", { ascending: true });

    // Non-core managers (Lead / Co-Lead) strictly query only their own domain.
    if (!isCore) {
      if (!viewerDomain) {
        queueMicrotask(() => {
          if (!active) return;
          setProfiles([]);
          setError("Your profile has no assigned team domain yet.");
          setLoading(false);
        });
        return () => {
          active = false;
        };
      }
      query = query.eq("domain", viewerDomain);
    }

    query.then(({ data, error: queryError }) => {
      if (!active) return;
      if (queryError) {
        setError(getErrorText(queryError));
      } else {
        setProfiles((data ?? []) as Profile[]);
        setError(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [
    configured,
    userId,
    viewerStatus,
    isManager,
    isCore,
    viewerDomain,
    reloadToken,
  ]);

  const coreMembers = useMemo(
    () =>
      isCore
        ? profiles.filter(
            (profile) =>
              checkIsCore(profile.role) &&
              (showRemoved
                ? profile.status === "active" || profile.status === "removed"
                : profile.status === "active"),
          )
        : [],
    [profiles, isCore, showRemoved],
  );

  const nonCoreProfiles = useMemo(
    () => profiles.filter((profile) => !checkIsCore(profile.role)),
    [profiles],
  );

  const scopedDomainProfiles = useMemo(() => {
    if (!isCore || domainFilter === "all") return nonCoreProfiles;
    return nonCoreProfiles.filter((profile) => profile.domain === domainFilter);
  }, [nonCoreProfiles, isCore, domainFilter]);

  const pendingList = useMemo(
    () =>
      scopedDomainProfiles.filter((profile) => profile.status === "pending"),
    [scopedDomainProfiles],
  );

  const memberList = useMemo(
    () =>
      scopedDomainProfiles.filter((profile) =>
        showRemoved
          ? profile.status === "active" || profile.status === "removed"
          : profile.status === "active",
      ),
    [scopedDomainProfiles, showRemoved],
  );

  const removedCount = useMemo(
    () =>
      profiles.filter((profile) => {
        if (profile.status !== "removed") return false;
        if (checkIsCore(profile.role)) return isCore;
        return !isCore || domainFilter === "all" || profile.domain === domainFilter;
      }).length,
    [profiles, isCore, domainFilter],
  );

  const currentCoLead = useMemo(
    () =>
      !isCore
        ? profiles.find(
            (profile) =>
              profile.status === "active" && profile.role === "co_lead",
          ) ?? null
        : null,
    [profiles, isCore],
  );

  const totalMembersTabCount = coreMembers.length + memberList.length;

  async function handleApprove(member: Profile) {
    setBusyId(member.id);
    try {
      const supabase = getSupabaseClient();
      const { error: rpcError } = await supabase.rpc("approve_member", {
        p_member: member.id,
      });
      if (rpcError) throw rpcError;

      setProfiles((prev) =>
        prev.map((row) =>
          row.id === member.id ? { ...row, status: "active" } : row,
        ),
      );
      showToast("success", `Approved ${member.full_name}.`);
    } catch (err) {
      showToast("error", getErrorText(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmRemove() {
    if (!confirmRemoveMember) return;
    const target = confirmRemoveMember;
    setBusyId(target.id);
    try {
      const supabase = getSupabaseClient();
      const { error: rpcError } = await supabase.rpc("remove_member", {
        p_member: target.id,
      });
      if (rpcError) throw rpcError;

      setProfiles((prev) =>
        prev.map((row) =>
          row.id === target.id ? { ...row, status: "removed" } : row,
        ),
      );
      setConfirmRemoveMember(null);
      showToast("success", `Removed access for ${target.full_name}.`);
    } catch (err) {
      showToast("error", getErrorText(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleChangeDomain(member: Profile, nextDomain: string) {
    if (!nextDomain || nextDomain === member.domain) return;
    setBusyId(member.id);
    try {
      const supabase = getSupabaseClient();
      const { error: rpcError } = await supabase.rpc("set_member_domain", {
        p_member: member.id,
        p_domain: nextDomain,
      });
      if (rpcError) throw rpcError;

      setProfiles((prev) =>
        prev.map((row) =>
          row.id === member.id ? { ...row, domain: nextDomain } : row,
        ),
      );
      showToast("success", `Moved ${member.full_name} to ${nextDomain}.`);
    } catch (err) {
      showToast("error", getErrorText(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmMakeCoLead() {
    if (!confirmMakeCoLead || !viewerDomain) return;
    const target = confirmMakeCoLead;
    setBusyId(target.id);
    try {
      const supabase = getSupabaseClient();
      const { error: rpcError } = await supabase.rpc("assign_role", {
        p_member: target.id,
        p_role: "co_lead",
        p_domain: viewerDomain,
      });
      if (rpcError) throw rpcError;

      setConfirmMakeCoLead(null);
      setReloadToken((prev) => prev + 1);
      showToast(
        "success",
        `${target.full_name} is now Co-Lead of ${viewerDomain}.`,
      );
    } catch (err) {
      showToast("error", getErrorText(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmRemoveCoLead() {
    if (!confirmRemoveCoLead) return;
    const target = confirmRemoveCoLead;
    setBusyId(target.id);
    try {
      const supabase = getSupabaseClient();
      const { error: rpcError } = await supabase.rpc("assign_role", {
        p_member: target.id,
        p_role: "member",
      });
      if (rpcError) throw rpcError;

      setConfirmRemoveCoLead(null);
      setReloadToken((prev) => prev + 1);
      showToast(
        "success",
        `Removed ${target.full_name} as Co-Lead.`,
      );
    } catch (err) {
      showToast("error", getErrorText(err));
    } finally {
      setBusyId(null);
    }
  }

  function openRoleEditor(member: Profile) {
    const initialRole = assignableRoles.includes(member.role)
      ? member.role
      : "member";
    setSelectedRole(initialRole);
    const matchingDomain = DOMAINS.find((d) => d === member.domain);
    setSelectedRoleDomain(matchingDomain ?? DOMAINS[0]);
    setRoleEditorMember(member);
  }

  const roleNeedsDomainPicker =
    roleEditorMember !== null &&
    (selectedRole === "lead" ||
      selectedRole === "co_lead" ||
      (selectedRole === "member" && !roleEditorMember.domain));

  async function handleAssignRole() {
    if (!roleEditorMember) return;
    const target = roleEditorMember;
    const pDomain = checkIsCore(selectedRole)
      ? null
      : roleNeedsDomainPicker
        ? selectedRoleDomain
        : target.domain;

    setBusyId(target.id);
    try {
      const supabase = getSupabaseClient();
      const { error: rpcError } = await supabase.rpc("assign_role", {
        p_member: target.id,
        p_role: selectedRole,
        p_domain: pDomain,
      });
      if (rpcError) throw rpcError;

      setProfiles((prev) =>
        prev.map((row) =>
          row.id === target.id
            ? {
                ...row,
                role: selectedRole,
                domain: pDomain,
              }
            : row,
        ),
      );
      setRoleEditorMember(null);
      showToast(
        "success",
        `Updated ${target.full_name} to ${formatRoleLabel(selectedRole)}.`,
      );
    } catch (err) {
      showToast("error", getErrorText(err));
    } finally {
      setBusyId(null);
    }
  }

  const isLoading =
    configured &&
    (authLoading ||
      (Boolean(userId) && viewerStatus === "active" && isManager && loading));

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      {configured && !authLoading && authError && (
        <div
          role="alert"
          className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
        >
          <p className="font-semibold text-gold">Could not verify access</p>
          <p className="mt-1 text-stone-text/90">{authError}</p>
        </div>
      )}

      {configured &&
        !authLoading &&
        !authError &&
        userId &&
        viewerStatus === "active" &&
        !isManager && <AccessDeniedCard />}

      {isLoading && (
        <div className="space-y-3" aria-label="Loading members">
          <div className="h-20 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-28 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-28 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
        </div>
      )}

      {configured &&
        !isLoading &&
        !authError &&
        userId &&
        viewerStatus === "active" &&
        isManager && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
                  Members
                </h1>
                <p className="mt-0.5 text-sm text-stone-muted">
                  {isCore
                    ? "Approve signups, manage roles, and organize teams."
                    : `Manage members in ${viewerDomain ?? "your team"}.`}
                </p>
                {!isCore && viewerDomain && (
                  <p className="mt-1.5 text-xs text-stone-muted">
                    Current Co-Lead:{" "}
                    {currentCoLead ? (
                      <span className="font-medium text-stone-text">
                        {currentCoLead.full_name}{" "}
                        <span className="font-mono text-gold">
                          ({currentCoLead.member_code})
                        </span>
                      </span>
                    ) : (
                      <span className="text-stone-text/80">None assigned</span>
                    )}
                  </p>
                )}
              </div>

              {isCore && (
                <div className="min-w-[200px]">
                  <label htmlFor="members-domain-filter" className="sr-only">
                    Filter by team
                  </label>
                  <select
                    id="members-domain-filter"
                    value={domainFilter}
                    onChange={(event) => setDomainFilter(event.target.value)}
                    className="min-h-10 w-full rounded-lg border border-stone-border bg-stone-surface px-3 text-sm text-stone-text focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                  >
                    <option value="all">All teams</option>
                    {DOMAINS.map((domain) => (
                      <option key={getDomainSlug(domain)} value={domain}>
                        {domain}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-border pb-3">
              <div
                role="tablist"
                aria-label="Member lists"
                className="inline-flex rounded-xl border border-stone-border bg-stone-surface p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "pending"}
                  onClick={() => setTab("pending")}
                  className={`min-h-9 rounded-lg px-3.5 text-xs font-medium transition ${
                    tab === "pending"
                      ? "bg-vermilion/25 text-gold ring-1 ring-gold/40"
                      : "text-stone-muted hover:text-stone-text"
                  }`}
                >
                  Pending approvals ({pendingList.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "members"}
                  onClick={() => setTab("members")}
                  className={`min-h-9 rounded-lg px-3.5 text-xs font-medium transition ${
                    tab === "members"
                      ? "bg-vermilion/25 text-gold ring-1 ring-gold/40"
                      : "text-stone-muted hover:text-stone-text"
                  }`}
                >
                  Members ({totalMembersTabCount})
                </button>
              </div>

              {tab === "members" && removedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowRemoved((prev) => !prev)}
                  aria-pressed={showRemoved}
                  className={`min-h-9 rounded-lg border px-3 text-xs font-medium transition ${
                    showRemoved
                      ? "border-danger-border bg-danger-soft text-danger-text"
                      : "border-stone-border bg-stone-surface text-stone-muted hover:text-stone-text"
                  }`}
                >
                  {showRemoved
                    ? "Hide removed"
                    : `Show removed (${removedCount})`}
                </button>
              )}
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
              >
                <p className="font-semibold text-gold">
                  Could not load members
                </p>
                <p className="mt-1 text-stone-text/90">{error}</p>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-sm font-medium text-stone-text transition hover:bg-vermilion-hover"
                >
                  Try again
                </button>
              </div>
            ) : tab === "pending" ? (
              pendingList.length === 0 ? (
                <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
                  <h2 className="text-base font-semibold text-stone-text">
                    No pending approvals
                  </h2>
                  <p className="mx-auto mt-1 max-w-sm text-sm text-stone-muted">
                    All member signups in this view have been reviewed.
                  </p>
                </section>
              ) : (
                <ul className="space-y-3" aria-label="Pending member approvals">
                  {pendingList.map((member) => {
                    const isBusy = busyId === member.id;
                    return (
                      <li
                        key={member.id}
                        className="rounded-2xl border border-gold/40 bg-stone-surface p-4 shadow-lg shadow-black/20 sm:p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="break-words text-base font-semibold text-stone-text">
                              {member.full_name}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs text-gold">
                                {member.member_code}
                              </span>
                              <TeamBadge
                                role={member.role}
                                domain={member.domain}
                              />
                              <span className="inline-flex items-center rounded-full border border-gold/50 bg-gold/15 px-2.5 py-0.5 text-xs font-medium text-gold">
                                Pending
                              </span>
                            </div>
                            {member.email && (
                              <p className="mt-1 text-xs text-stone-muted">
                                {member.email}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleApprove(member)}
                              disabled={isBusy}
                              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-teal px-4 text-xs font-semibold text-stone-text transition hover:bg-teal/85 disabled:opacity-50"
                            >
                              {isBusy ? "Working..." : "Approve"}
                            </button>
                            {canRemove && (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveMember(member)}
                                disabled={isBusy}
                                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-stone-border bg-stone-bg px-3.5 text-xs font-medium text-stone-muted transition hover:border-vermilion/70 hover:bg-vermilion/15 hover:text-stone-text disabled:opacity-50"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : (
              <div className="space-y-6">
                {isCore && coreMembers.length > 0 && (
                  <section aria-labelledby="core-team-heading" className="space-y-3">
                    <div className="flex items-center justify-between border-b border-gold/30 pb-2">
                      <h2
                        id="core-team-heading"
                        className="text-sm font-semibold text-gold"
                      >
                        Core Team ({coreMembers.length})
                      </h2>
                      <span className="text-xs text-stone-muted">
                        Club-wide leadership
                      </span>
                    </div>

                    <ul className="space-y-3" aria-label="Core team members">
                      {coreMembers.map((member) => {
                        const isBusy = busyId === member.id;
                        const isSelf = member.id === userId;
                        const isRemoved = member.status === "removed";
                        const canEditThisRole =
                          viewer.isPresident &&
                          !isSelf &&
                          member.role !== "president";

                        return (
                          <li
                            key={member.id}
                            className={`rounded-2xl border p-4 shadow-lg shadow-black/20 sm:p-5 ${
                              isRemoved
                                ? "border-vermilion/40 bg-stone-surface/60 opacity-85"
                                : "border-gold/35 bg-stone-surface"
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="break-words text-base font-semibold text-stone-text">
                                    {member.full_name}
                                  </p>
                                  {isSelf && (
                                    <span className="inline-flex items-center rounded-full border border-gold/50 bg-gold/15 px-2 py-0.5 text-[11px] font-medium text-gold">
                                      You
                                    </span>
                                  )}
                                  {isRemoved && (
                                    <span className="inline-flex items-center rounded-full border border-danger-border bg-danger-soft px-2 py-0.5 text-[11px] font-medium text-danger-text">
                                      Removed
                                    </span>
                                  )}
                                </div>

                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs text-gold">
                                    {member.member_code}
                                  </span>
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getRoleBadgeClasses(
                                      member.role,
                                    )}`}
                                  >
                                    {formatRoleLabel(member.role)}
                                  </span>
                                  <TeamBadge
                                    role={member.role}
                                    domain={member.domain}
                                  />
                                  <span className="text-xs text-stone-muted">
                                    {member.stars} stars
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {canEditThisRole && (
                                  <button
                                    type="button"
                                    onClick={() => openRoleEditor(member)}
                                    disabled={isBusy}
                                    className="inline-flex min-h-9 items-center justify-center rounded-lg border border-gold/50 bg-gold/10 px-3 text-xs font-medium text-gold transition hover:bg-gold/20 disabled:opacity-50"
                                  >
                                    Assign role
                                  </button>
                                )}

                                {isRemoved && (
                                  <button
                                    type="button"
                                    onClick={() => handleApprove(member)}
                                    disabled={isBusy}
                                    className="inline-flex min-h-9 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-3 text-xs font-medium text-stone-text transition hover:bg-teal/35 disabled:opacity-50"
                                  >
                                    Re-approve
                                  </button>
                                )}

                                {canRemove && !isRemoved && !isSelf && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveMember(member)}
                                    disabled={isBusy}
                                    className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-muted transition hover:border-vermilion/70 hover:bg-vermilion/15 hover:text-stone-text disabled:opacity-50"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                <section aria-labelledby="team-members-heading" className="space-y-3">
                  {isCore && (
                    <div className="flex items-center justify-between border-b border-stone-border pb-2">
                      <h2
                        id="team-members-heading"
                        className="text-sm font-semibold text-stone-text"
                      >
                        {domainFilter === "all"
                          ? `Team Members (${memberList.length})`
                          : `${domainFilter} (${memberList.length})`}
                      </h2>
                    </div>
                  )}

                  {memberList.length === 0 ? (
                    <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
                      <h3 className="text-base font-semibold text-stone-text">
                        No members found
                      </h3>
                      <p className="mx-auto mt-1 max-w-sm text-sm text-stone-muted">
                        No team members match the current filter.
                      </p>
                    </section>
                  ) : (
                    <ul className="space-y-3" aria-label="Club members">
                      {memberList.map((member) => {
                        const isBusy = busyId === member.id;
                        const isSelf = member.id === userId;
                        const isRemoved = member.status === "removed";
                        const canEditThisRole =
                          isCore && !isSelf && !checkIsCore(member.role);

                        return (
                          <li
                            key={member.id}
                            className={`rounded-2xl border p-4 shadow-lg shadow-black/20 sm:p-5 ${
                              isRemoved
                                ? "border-vermilion/40 bg-stone-surface/60 opacity-85"
                                : "border-stone-border bg-stone-surface"
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="break-words text-base font-semibold text-stone-text">
                                    {member.full_name}
                                  </p>
                                  {isSelf && (
                                    <span className="inline-flex items-center rounded-full border border-gold/50 bg-gold/15 px-2 py-0.5 text-[11px] font-medium text-gold">
                                      You
                                    </span>
                                  )}
                                  {isRemoved && (
                                    <span className="inline-flex items-center rounded-full border border-danger-border bg-danger-soft px-2 py-0.5 text-[11px] font-medium text-danger-text">
                                      Removed
                                    </span>
                                  )}
                                </div>

                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs text-gold">
                                    {member.member_code}
                                  </span>
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getRoleBadgeClasses(
                                      member.role,
                                    )}`}
                                  >
                                    {formatRoleLabel(member.role)}
                                  </span>
                                  <TeamBadge
                                    role={member.role}
                                    domain={member.domain}
                                  />
                                  <span className="text-xs text-stone-muted">
                                    {member.stars} stars
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {isCore && !checkIsCore(member.role) && (
                                  <select
                                    aria-label={`Change domain for ${member.full_name}`}
                                    value={member.domain ?? ""}
                                    onChange={(event) =>
                                      handleChangeDomain(
                                        member,
                                        event.target.value,
                                      )
                                    }
                                    disabled={isBusy}
                                    className="min-h-9 rounded-lg border border-stone-border bg-stone-bg px-2.5 text-xs text-stone-text focus:border-gold focus:outline-none disabled:opacity-50"
                                  >
                                    {!member.domain && (
                                      <option value="">Set team...</option>
                                    )}
                                    {DOMAINS.map((domain) => (
                                      <option
                                        key={getDomainSlug(domain)}
                                        value={domain}
                                      >
                                        {domain}
                                      </option>
                                    ))}
                                  </select>
                                )}

                                {isTeamLead &&
                                  !isRemoved &&
                                  !isSelf &&
                                  member.role === "member" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmMakeCoLead(member)
                                      }
                                      disabled={isBusy}
                                      className="inline-flex min-h-9 items-center justify-center rounded-lg border border-primary-border bg-primary-soft px-3 text-xs font-semibold text-primary-text transition hover:opacity-90 disabled:opacity-50"
                                    >
                                      Make Co-Lead
                                    </button>
                                  )}

                                {isTeamLead &&
                                  !isRemoved &&
                                  !isSelf &&
                                  member.role === "co_lead" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmRemoveCoLead(member)
                                      }
                                      disabled={isBusy}
                                      className="inline-flex min-h-9 items-center justify-center rounded-lg border border-gold/50 bg-gold/10 px-3 text-xs font-medium text-gold transition hover:bg-gold/20 disabled:opacity-50"
                                    >
                                      Remove as Co-Lead
                                    </button>
                                  )}

                                {canEditThisRole && (
                                  <button
                                    type="button"
                                    onClick={() => openRoleEditor(member)}
                                    disabled={isBusy}
                                    className="inline-flex min-h-9 items-center justify-center rounded-lg border border-gold/50 bg-gold/10 px-3 text-xs font-medium text-gold transition hover:bg-gold/20 disabled:opacity-50"
                                  >
                                    Assign role
                                  </button>
                                )}

                                {isRemoved && (
                                  <button
                                    type="button"
                                    onClick={() => handleApprove(member)}
                                    disabled={isBusy}
                                    className="inline-flex min-h-9 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-3 text-xs font-medium text-stone-text transition hover:bg-teal/35 disabled:opacity-50"
                                  >
                                    Re-approve
                                  </button>
                                )}

                                {canRemove && !isRemoved && !isSelf && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveMember(member)}
                                    disabled={isBusy}
                                    className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-muted transition hover:border-vermilion/70 hover:bg-vermilion/15 hover:text-stone-text disabled:opacity-50"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </>
        )}

      {/* Remove confirmation dialog */}
      {confirmRemoveMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-vermilion/70 bg-stone-surface p-6 shadow-2xl">
            <h2
              id="remove-dialog-title"
              className="text-lg font-semibold text-stone-text"
            >
              Remove member?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-muted">
              This will revoke portal access for{" "}
              <span className="font-medium text-stone-text">
                {confirmRemoveMember.full_name}
              </span>{" "}
              ({confirmRemoveMember.member_code}).
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveMember(null)}
                disabled={busyId === confirmRemoveMember.id}
                className="min-h-10 rounded-xl border border-stone-border bg-stone-bg px-4 text-sm font-medium text-stone-text transition hover:border-stone-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                disabled={busyId === confirmRemoveMember.id}
                className="min-h-10 rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:opacity-60"
              >
                {busyId === confirmRemoveMember.id
                  ? "Removing..."
                  : "Confirm remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Make Co-Lead confirmation dialog (Lead only) */}
      {confirmMakeCoLead && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="make-colead-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-primary-border bg-stone-surface p-6 shadow-2xl">
            <h2
              id="make-colead-dialog-title"
              className="text-lg font-semibold text-stone-text"
            >
              Make Co-Lead?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-muted">
              {currentCoLead ? (
                <>
                  Appointing{" "}
                  <span className="font-medium text-stone-text">
                    {confirmMakeCoLead.full_name}
                  </span>{" "}
                  ({confirmMakeCoLead.member_code}) as Co-Lead will move the
                  current Co-Lead,{" "}
                  <span className="font-medium text-stone-text">
                    {currentCoLead.full_name}
                  </span>{" "}
                  ({currentCoLead.member_code}), back to a regular member.
                </>
              ) : (
                <>
                  Appoint{" "}
                  <span className="font-medium text-stone-text">
                    {confirmMakeCoLead.full_name}
                  </span>{" "}
                  ({confirmMakeCoLead.member_code}) as Co-Lead for{" "}
                  <span className="font-medium text-stone-text">
                    {viewerDomain ?? "your team"}
                  </span>
                  ?
                </>
              )}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmMakeCoLead(null)}
                disabled={busyId === confirmMakeCoLead.id}
                className="min-h-10 rounded-xl border border-stone-border bg-stone-bg px-4 text-sm font-medium text-stone-text transition hover:border-stone-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMakeCoLead}
                disabled={busyId === confirmMakeCoLead.id}
                className="min-h-10 rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:opacity-60"
              >
                {busyId === confirmMakeCoLead.id
                  ? "Saving..."
                  : "Confirm Co-Lead"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove as Co-Lead confirmation dialog (Lead only) */}
      {confirmRemoveCoLead && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-colead-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-gold/50 bg-stone-surface p-6 shadow-2xl">
            <h2
              id="remove-colead-dialog-title"
              className="text-lg font-semibold text-stone-text"
            >
              Remove as Co-Lead?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-muted">
              This will move{" "}
              <span className="font-medium text-stone-text">
                {confirmRemoveCoLead.full_name}
              </span>{" "}
              ({confirmRemoveCoLead.member_code}) back to a regular member in{" "}
              <span className="font-medium text-stone-text">
                {viewerDomain ?? "your team"}
              </span>
              .
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveCoLead(null)}
                disabled={busyId === confirmRemoveCoLead.id}
                className="min-h-10 rounded-xl border border-stone-border bg-stone-bg px-4 text-sm font-medium text-stone-text transition hover:border-stone-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoveCoLead}
                disabled={busyId === confirmRemoveCoLead.id}
                className="min-h-10 rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:opacity-60"
              >
                {busyId === confirmRemoveCoLead.id
                  ? "Removing..."
                  : "Confirm remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign role dialog (Core only) */}
      {roleEditorMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-gold/50 bg-stone-surface p-6 shadow-2xl">
            <h2
              id="role-dialog-title"
              className="text-lg font-semibold text-stone-text"
            >
              Assign role
            </h2>
            <p className="mt-1 text-xs text-stone-muted">
              {roleEditorMember.full_name} ({roleEditorMember.member_code})
            </p>

            <div className="mt-4 space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="assign-role-select"
                  className="block text-sm font-medium text-stone-text"
                >
                  Role
                </label>
                <select
                  id="assign-role-select"
                  value={selectedRole}
                  onChange={(event) =>
                    setSelectedRole(event.target.value as ClubRole)
                  }
                  className="min-h-11 w-full rounded-lg border border-stone-border bg-stone-bg px-3 text-sm text-stone-text focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                >
                  {assignableRoles.map((r) => (
                    <option key={r} value={r}>
                      {formatRoleLabel(r)}
                    </option>
                  ))}
                </select>
              </div>

              {roleNeedsDomainPicker && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="assign-role-domain"
                    className="block text-sm font-medium text-stone-text"
                  >
                    Team domain
                  </label>
                  <select
                    id="assign-role-domain"
                    value={selectedRoleDomain}
                    onChange={(event) =>
                      setSelectedRoleDomain(event.target.value as DomainName)
                    }
                    className="min-h-11 w-full rounded-lg border border-stone-border bg-stone-bg px-3 text-sm text-stone-text focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                  >
                    {DOMAINS.map((domain) => (
                      <option key={getDomainSlug(domain)} value={domain}>
                        {domain}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {checkIsCore(selectedRole) && (
                <p className="rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-xs text-gold">
                  Core Team roles belong to no domain (club-wide).
                </p>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRoleEditorMember(null)}
                disabled={busyId === roleEditorMember.id}
                className="min-h-10 rounded-xl border border-stone-border bg-stone-bg px-4 text-sm font-medium text-stone-text transition hover:border-stone-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAssignRole}
                disabled={busyId === roleEditorMember.id}
                className="min-h-10 rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:opacity-60"
              >
                {busyId === roleEditorMember.id ? "Saving..." : "Save role"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}
