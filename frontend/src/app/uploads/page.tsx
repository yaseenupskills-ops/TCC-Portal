"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { StarIcon } from "@/components/StarIcon";
import { formatDomainLabel } from "@/lib/domains";
import { getSupabaseClient, type UploadItem } from "@/lib/supabase";
import { useAuthSession } from "@/lib/use-auth-session";
import {
  SIGNED_URL_EXPIRES_SECONDS,
  UPLOADS_BUCKET,
  formatUploadDate,
  formatUploadError,
} from "@/lib/uploads";

function getSafeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export default function MyUploadsPage() {
  const { configured, userId, isLead, loading: authLoading, error: authError } =
    useAuthSession();

  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [viewingId, setViewingId] = useState<string | null>(null);
  const [fallbackSignedUrls, setFallbackSignedUrls] = useState<
    Record<string, string>
  >({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [reloadToken, setReloadToken] = useState(0);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!configured || !userId) return;

    let active = true;
    const supabase = getSupabaseClient();

    supabase
      .from("uploads")
      .select(
        "id, kind, title, description, domain, file_path, link_url, stars_awarded, created_at",
      )
      .eq("member_id", userId)
      .order("created_at", { ascending: false })
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) {
          setError(formatUploadError(queryError));
        } else {
          setUploads((data ?? []) as UploadItem[]);
          setError(null);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [configured, userId, reloadToken]);

  async function handleViewFile(item: UploadItem) {
    if (!item.file_path) return;
    setViewingId(item.id);
    setActionError(null);
    setActionNotice(null);

    // Open a blank window synchronously so popup blockers allow the signed URL.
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
        throw signedError ?? new Error("Could not generate a link to this file.");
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
      setActionError(formatUploadError(err));
    } finally {
      setViewingId(null);
    }
  }

  async function handleConfirmDelete(item: UploadItem) {
    setDeletingId(item.id);
    setActionError(null);
    setActionNotice(null);

    try {
      const supabase = getSupabaseClient();
      const { error: deleteError } = await supabase
        .from("uploads")
        .delete()
        .eq("id", item.id);

      if (deleteError) {
        throw deleteError;
      }

      let storageWarning: string | null = null;
      if (item.file_path) {
        const { error: storageError } = await supabase.storage
          .from(UPLOADS_BUCKET)
          .remove([item.file_path]);

        if (storageError) {
          storageWarning =
            "Upload removed and stars updated, but the stored file could not be cleaned up automatically.";
        }
      }

      setUploads((prev) => prev.filter((row) => row.id !== item.id));
      setConfirmDeleteId(null);
      setFallbackSignedUrls((prev) => {
        if (!(item.id in prev)) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });

      if (storageWarning) {
        setActionNotice(storageWarning);
      } else {
        setActionNotice(
          item.stars_awarded > 0
            ? `Deleted "${item.title}". ${item.stars_awarded} stars were deducted automatically.`
            : `Deleted "${item.title}".`,
        );
      }
    } catch (err) {
      setActionError(formatUploadError(err));
    } finally {
      setDeletingId(null);
    }
  }

  const isLoading = configured && (authLoading || (Boolean(userId) && loading));

  return (
    <AppShell maxWidth="2xl" disableLogout={authLoading} isLead={isLead}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
            My uploads
          </h1>
          <p className="mt-0.5 text-sm text-stone-muted">
            Your certificates and work items, newest first.
          </p>
        </div>

        {configured && userId && (
          <Link
            href="/upload"
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
          >
            New upload
          </Link>
        )}
      </div>

      {actionNotice && (
        <div
          role="status"
          className="rounded-xl border border-teal/60 bg-teal/15 px-4 py-3 text-sm text-stone-text"
        >
          {actionNotice}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-vermilion/60 bg-vermilion/15 px-4 py-3 text-sm text-stone-text"
        >
          {actionError}
        </div>
      )}

      {isLoading && (
        <div className="space-y-3" aria-label="Loading uploads">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-2xl border border-stone-border bg-stone-surface"
            />
          ))}
        </div>
      )}

      {configured && !authLoading && (authError || error) && (
        <div
          role="alert"
          className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
        >
          <p className="font-semibold text-gold">Could not load uploads</p>
          <p className="mt-1 leading-relaxed text-stone-text/90">
            {authError ?? error}
          </p>
          {userId && (
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-sm font-medium text-stone-text transition hover:bg-vermilion-hover"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {configured && !isLoading && !authError && !error && userId && (
        <>
          {uploads.length === 0 ? (
            <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
              <div
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold"
                aria-hidden="true"
              >
                <StarIcon className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-stone-text">
                No uploads yet
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-stone-muted">
                Upload a certificate or share a project link to start earning
                stars on the leaderboard.
              </p>
              <Link
                href="/upload"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-vermilion px-5 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
              >
                Upload your first item
              </Link>
            </section>
          ) : (
            <ul className="space-y-3" aria-label="Uploaded items">
              {uploads.map((item) => {
                const safeLink = getSafeExternalUrl(item.link_url);
                const confirming = confirmDeleteId === item.id;
                const isDeleting = deletingId === item.id;
                const isViewing = viewingId === item.id;
                const fallbackUrl = fallbackSignedUrls[item.id];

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

                          {item.domain && (
                            <span className="inline-flex items-center rounded-full border border-teal/60 bg-teal/20 px-2.5 py-0.5 text-xs font-medium text-stone-text">
                              {formatDomainLabel(item.domain)}
                            </span>
                          )}

                          <span className="text-xs text-stone-muted">
                            {formatUploadDate(item.created_at)}
                          </span>
                        </div>

                        <h2 className="mt-2 break-words text-base font-semibold text-stone-text">
                          {item.title}
                        </h2>

                        {item.description && (
                          <p className="mt-1 break-words text-sm leading-relaxed text-stone-muted">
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
                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-3.5 text-xs font-medium text-stone-text transition hover:bg-teal/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isViewing ? "Opening..." : "View"}
                        </button>
                      )}

                      {safeLink && (
                        <a
                          href={safeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-3.5 text-xs font-medium text-stone-text transition hover:bg-teal/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
                        >
                          Open link
                        </a>
                      )}

                      {fallbackUrl && (
                        <a
                          href={fallbackUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-gold/50 bg-gold/10 px-3.5 text-xs font-medium text-gold transition hover:bg-gold/20"
                        >
                          Open file (60s link)
                        </a>
                      )}

                      <div className="ml-auto flex flex-wrap items-center gap-2">
                        {confirming ? (
                          <>
                            <span className="text-xs text-stone-muted">
                              Remove this upload?
                            </span>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={isDeleting}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-text transition hover:border-stone-muted disabled:opacity-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(item)}
                              disabled={isDeleting}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg bg-vermilion px-3 text-xs font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isDeleting ? "Deleting..." : "Confirm delete"}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(item.id);
                              setActionError(null);
                              setActionNotice(null);
                            }}
                            disabled={isDeleting}
                            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-muted transition hover:border-vermilion/70 hover:bg-vermilion/15 hover:text-stone-text focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </AppShell>
  );
}
