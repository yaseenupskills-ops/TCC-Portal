"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { AppShell } from "@/components/AppShell";
import { StarIcon } from "@/components/StarIcon";
import { TeamBadge } from "@/components/TeamBadge";
import { Toast, type ToastMessage } from "@/components/Toast";
import { DOMAINS, getDomainSlug } from "@/lib/domains";
import { isCore as checkIsCore, type ClubRole } from "@/lib/roles";
import { getSupabaseClient, type UploadItem } from "@/lib/supabase";
import { getSafeHttpUrl } from "@/lib/tasks";
import {
  SIGNED_URL_EXPIRES_SECONDS,
  UPLOADS_BUCKET,
  formatUploadDate,
  formatUploadError,
} from "@/lib/uploads";
import { useViewer } from "@/lib/use-auth-session";

interface ManagedMember {
  id: string;
  member_code: string;
  full_name: string;
  domain: string | null;
  role: ClubRole | null;
  stars: number;
}

interface ReviewUpload extends UploadItem {
  member_id: string;
}

const STAR_PRESETS = [-10, -5, 5, 10] as const;

export default function ReviewUploadsPage() {
  const viewer = useViewer();
  const {
    configured,
    userId,
    isCore,
    isManager,
    domain: viewerDomain,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [members, setMembers] = useState<ManagedMember[]>([]);
  const [uploads, setUploads] = useState<ReviewUpload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [memberFilter, setMemberFilter] = useState<string>("all");
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [fallbackSignedUrls, setFallbackSignedUrls] = useState<
    Record<string, string>
  >({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [adjustingMemberId, setAdjustingMemberId] = useState<string | null>(
    null,
  );
  const [customDeltas, setCustomDeltas] = useState<Record<string, string>>({});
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

  useEffect(() => {
    if (!configured || !userId || viewerStatus !== "active" || !isManager) {
      return;
    }

    let active = true;
    const supabase = getSupabaseClient();

    async function load() {
      try {
        let membersQuery = supabase
          .from("profiles")
          .select("id, member_code, full_name, domain, role, stars")
          .order("full_name", { ascending: true });

        if (!isCore) {
          if (!viewerDomain) {
            setMembers([]);
            setUploads([]);
            setError("Your profile has no assigned team domain yet.");
            setLoading(false);
            return;
          }
          membersQuery = membersQuery.eq("domain", viewerDomain);
        }

        const { data: memberRows, error: membersError } = await membersQuery;
        if (!active) return;
        if (membersError) throw membersError;

        const loadedMembers = (memberRows ?? []) as ManagedMember[];
        setMembers(loadedMembers);

        if (!isCore && loadedMembers.length === 0) {
          setUploads([]);
          setError(null);
          setLoading(false);
          return;
        }

        let uploadsQuery = supabase
          .from("uploads")
          .select(
            "id, member_id, kind, title, description, domain, file_path, link_url, stars_awarded, created_at",
          )
          .order("created_at", { ascending: false });

        if (!isCore) {
          uploadsQuery = uploadsQuery.in(
            "member_id",
            loadedMembers.map((m) => m.id),
          );
        }

        const { data: uploadRows, error: uploadsError } = await uploadsQuery;
        if (!active) return;
        if (uploadsError) throw uploadsError;

        setUploads((uploadRows ?? []) as ReviewUpload[]);
        setError(null);
      } catch (err) {
        if (active) setError(formatUploadError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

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

  const memberById = useMemo(() => {
    const map = new Map<string, ManagedMember>();
    for (const member of members) {
      map.set(member.id, member);
    }
    return map;
  }, [members]);

  const filterableMembers = useMemo(() => {
    if (!isCore || domainFilter === "all") return members;
    return members.filter(
      (m) => !checkIsCore(m.role) && m.domain === domainFilter,
    );
  }, [members, isCore, domainFilter]);

  const filteredUploads = useMemo(() => {
    return uploads.filter((upload) => {
      const owner = memberById.get(upload.member_id);
      if (
        isCore &&
        domainFilter !== "all" &&
        (checkIsCore(owner?.role) || owner?.domain !== domainFilter)
      ) {
        return false;
      }
      if (memberFilter !== "all" && upload.member_id !== memberFilter) {
        return false;
      }
      return true;
    });
  }, [uploads, memberById, isCore, domainFilter, memberFilter]);

  async function handleViewFile(item: ReviewUpload) {
    if (!item.file_path) return;
    setViewingId(item.id);

    const popup = window.open("", "_blank");
    if (popup) {
      popup.opener = null;
    }

    try {
      const supabase = getSupabaseClient();
      const { data, error: signedError } = await supabase.storage
        .from(UPLOADS_BUCKET)
        .createSignedUrl(item.file_path, SIGNED_URL_EXPIRES_SECONDS);

      if (signedError || !data?.signedUrl) {
        throw signedError ?? new Error("Could not generate a file link.");
      }

      if (popup) {
        popup.location.href = data.signedUrl;
      } else {
        setFallbackSignedUrls((prev) => ({
          ...prev,
          [item.id]: data.signedUrl,
        }));
      }
    } catch (err) {
      if (popup) popup.close();
      showToast("error", formatUploadError(err));
    } finally {
      setViewingId(null);
    }
  }

  async function handleConfirmDelete(item: ReviewUpload) {
    setDeletingId(item.id);
    try {
      const supabase = getSupabaseClient();
      const { error: deleteError } = await supabase
        .from("uploads")
        .delete()
        .eq("id", item.id);

      if (deleteError) throw deleteError;

      if (item.file_path) {
        await supabase.storage
          .from(UPLOADS_BUCKET)
          .remove([item.file_path])
          .catch(() => {});
      }

      setUploads((prev) => prev.filter((row) => row.id !== item.id));
      if (item.stars_awarded > 0) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === item.member_id
              ? { ...m, stars: Math.max(m.stars - item.stars_awarded, 0) }
              : m,
          ),
        );
      }
      setConfirmDeleteId(null);
      showToast(
        "success",
        item.stars_awarded > 0
          ? `Deleted "${item.title}" (${item.stars_awarded} stars deducted).`
          : `Deleted "${item.title}".`,
      );
    } catch (err) {
      showToast("error", formatUploadError(err));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAdjustStars(memberId: string, delta: number) {
    if (!Number.isInteger(delta) || delta === 0) {
      showToast("error", "Enter a non-zero whole number of stars.");
      return;
    }

    setAdjustingMemberId(memberId);
    try {
      const supabase = getSupabaseClient();
      const { error: rpcError } = await supabase.rpc("adjust_stars", {
        p_member_id: memberId,
        p_delta: delta,
      });

      if (rpcError) throw rpcError;

      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? { ...m, stars: Math.max(m.stars + delta, 0) }
            : m,
        ),
      );
      setCustomDeltas((prev) => ({ ...prev, [memberId]: "" }));

      const target = memberById.get(memberId);
      showToast(
        "success",
        `Adjusted ${target?.full_name ?? "member"}'s stars by ${
          delta > 0 ? `+${delta}` : delta
        }.`,
      );
    } catch (err) {
      showToast("error", formatUploadError(err));
    } finally {
      setAdjustingMemberId(null);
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
        <div className="space-y-3" aria-label="Loading uploads review">
          <div className="h-20 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-36 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
        </div>
      )}

      {configured &&
        !isLoading &&
        !authError &&
        userId &&
        viewerStatus === "active" &&
        isManager && (
          <>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
                Review uploads
              </h1>
              <p className="mt-0.5 text-sm text-stone-muted">
                {isCore
                  ? "Review certificates and work across all teams, delete invalid uploads, or adjust stars."
                  : `Review uploads and adjust stars for ${
                      viewerDomain ?? "your team"
                    }.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isCore && (
                <div className="min-w-[190px] flex-1 sm:flex-none">
                  <label htmlFor="review-domain-filter" className="sr-only">
                    Filter by team
                  </label>
                  <select
                    id="review-domain-filter"
                    value={domainFilter}
                    onChange={(event) => {
                      setDomainFilter(event.target.value);
                      setMemberFilter("all");
                    }}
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

              <div className="min-w-[220px] flex-1 sm:flex-none">
                <label htmlFor="review-member-filter" className="sr-only">
                  Filter by member
                </label>
                <select
                  id="review-member-filter"
                  value={memberFilter}
                  onChange={(event) => setMemberFilter(event.target.value)}
                  className="min-h-10 w-full rounded-lg border border-stone-border bg-stone-surface px-3 text-sm text-stone-text focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
                >
                  <option value="all">All members</option>
                  {filterableMembers.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.full_name} ({member.member_code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
              >
                <p className="font-semibold text-gold">
                  Could not load uploads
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
            ) : filteredUploads.length === 0 ? (
              <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
                <h2 className="text-base font-semibold text-stone-text">
                  No uploads to review
                </h2>
                <p className="mx-auto mt-1 max-w-sm text-sm text-stone-muted">
                  No member uploads match the current filter.
                </p>
              </section>
            ) : (
              <ul className="space-y-3" aria-label="Uploads for review">
                {filteredUploads.map((item) => {
                  const owner = memberById.get(item.member_id);
                  const safeLink = getSafeHttpUrl(item.link_url);
                  const confirming = confirmDeleteId === item.id;
                  const isDeleting = deletingId === item.id;
                  const isViewing = viewingId === item.id;
                  const isAdjusting = adjustingMemberId === item.member_id;
                  const fallbackUrl = fallbackSignedUrls[item.id];
                  const customDeltaVal = customDeltas[item.member_id] ?? "";

                  return (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-stone-border bg-stone-surface p-4 shadow-lg shadow-black/20 sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                item.kind === "certificate"
                                  ? "border-gold/50 bg-gold/15 text-gold"
                                  : "border-vermilion/60 bg-vermilion/20 text-stone-text"
                              }`}
                            >
                              {item.kind === "certificate"
                                ? "Certificate"
                                : "Work"}
                            </span>
                            <TeamBadge
                              role={owner?.role}
                              domain={owner?.domain ?? item.domain}
                            />
                            <span className="text-xs text-stone-muted">
                              {formatUploadDate(item.created_at)}
                            </span>
                          </div>

                          <h2 className="mt-2 break-words text-base font-semibold text-stone-text">
                            {item.title}
                          </h2>

                          <p className="mt-0.5 text-xs text-stone-muted">
                            By{" "}
                            <span className="font-medium text-stone-text">
                              {owner?.full_name ?? "Unknown member"}
                            </span>{" "}
                            {owner?.member_code && (
                              <span className="font-mono text-gold">
                                ({owner.member_code})
                              </span>
                            )}
                            {owner && (
                              <span className="ml-2 text-stone-muted">
                                · Total: {owner.stars} stars
                              </span>
                            )}
                          </p>

                          {item.description && (
                            <p className="mt-1.5 break-words text-sm text-stone-muted">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-stone-border bg-stone-bg px-3 py-1.5 text-sm font-semibold tabular-nums">
                          <StarIcon
                            className={`h-4 w-4 ${
                              item.stars_awarded > 0
                                ? "text-gold"
                                : "text-stone-muted"
                            }`}
                          />
                          <span
                            className={
                              item.stars_awarded > 0
                                ? "text-gold"
                                : "text-stone-muted"
                            }
                          >
                            {item.stars_awarded > 0
                              ? `+${item.stars_awarded}`
                              : "0"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-border/70 pt-3.5">
                        {item.file_path && (
                          <button
                            type="button"
                            onClick={() => handleViewFile(item)}
                            disabled={isViewing || isDeleting}
                            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-3.5 text-xs font-medium text-stone-text transition hover:bg-teal/35 disabled:opacity-50"
                          >
                            {isViewing ? "Opening..." : "View file"}
                          </button>
                        )}
                        {safeLink && (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-3.5 text-xs font-medium text-stone-text transition hover:bg-teal/35"
                          >
                            Open link ↗
                          </a>
                        )}
                        {fallbackUrl && (
                          <a
                            href={fallbackUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-gold/50 bg-gold/10 px-3.5 text-xs font-medium text-gold"
                          >
                            Open file (60s)
                          </a>
                        )}

                        <div className="ml-auto flex flex-wrap items-center gap-2">
                          {confirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                disabled={isDeleting}
                                className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-text"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConfirmDelete(item)}
                                disabled={isDeleting}
                                className="inline-flex min-h-9 items-center justify-center rounded-lg bg-vermilion px-3 text-xs font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:opacity-60"
                              >
                                {isDeleting ? "Deleting..." : "Confirm delete"}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              disabled={isDeleting}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-muted transition hover:border-vermilion/70 hover:bg-vermilion/15 hover:text-stone-text"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-border/50 pt-3">
                        <span className="text-xs font-medium text-stone-muted">
                          Adjust stars:
                        </span>
                        {STAR_PRESETS.map((delta) => (
                          <button
                            key={delta}
                            type="button"
                            onClick={() =>
                              handleAdjustStars(item.member_id, delta)
                            }
                            disabled={isAdjusting}
                            className={`min-h-8 rounded-lg border px-2.5 font-mono text-xs font-medium transition disabled:opacity-50 ${
                              delta > 0
                                ? "border-success-border bg-success-soft text-success-text hover:opacity-85"
                                : "border-danger-border bg-danger-soft text-danger-text hover:opacity-85"
                            }`}
                          >
                            {delta > 0 ? `+${delta}` : delta}
                          </button>
                        ))}
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            const parsed = Number.parseInt(customDeltaVal, 10);
                            handleAdjustStars(item.member_id, parsed);
                          }}
                          className="inline-flex items-center gap-1.5"
                        >
                          <input
                            type="number"
                            step="1"
                            aria-label="Custom star adjustment"
                            value={customDeltaVal}
                            onChange={(event) =>
                              setCustomDeltas((prev) => ({
                                ...prev,
                                [item.member_id]: event.target.value,
                              }))
                            }
                            placeholder="±qty"
                            disabled={isAdjusting}
                            className="h-8 w-16 rounded-lg border border-stone-border bg-stone-bg px-2 font-mono text-xs text-stone-text focus:border-gold focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={isAdjusting || !customDeltaVal.trim()}
                            className="h-8 rounded-lg border border-gold/50 bg-gold/15 px-2.5 text-xs font-medium text-gold transition hover:bg-gold/25 disabled:opacity-50"
                          >
                            Apply
                          </button>
                        </form>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}
