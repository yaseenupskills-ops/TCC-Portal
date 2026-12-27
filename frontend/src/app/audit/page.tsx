"use client";

import { useCallback, useEffect, useState } from "react";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { AppShell } from "@/components/AppShell";
import { TeamBadge } from "@/components/TeamBadge";
import { formatSessionDateTime } from "@/lib/attendance";
import type { ClubRole } from "@/lib/roles";
import { getSupabaseClient, type AuditLogRow } from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";

interface NameSnippet {
  id: string;
  full_name: string;
  member_code: string;
  role: ClubRole | null;
  domain: string | null;
}

function formatDetails(detail: unknown): string {
  if (detail === null || detail === undefined) return "";
  if (typeof detail === "string") return detail;
  try {
    return JSON.stringify(detail);
  } catch {
    return String(detail);
  }
}

export default function AuditLogPage() {
  const viewer = useViewer();
  const {
    configured,
    userId,
    isCore,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [nameMap, setNameMap] = useState<Record<string, NameSnippet>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!configured || !userId || viewerStatus !== "active" || !isCore) {
      return;
    }

    let active = true;
    const supabase = getSupabaseClient();

    async function load() {
      try {
        const { data: logData, error: logError } = await supabase
          .from("audit_log")
          .select("id, actor_id, action, target_id, detail, created_at")
          .order("created_at", { ascending: false })
          .limit(100);

        if (!active) return;
        if (logError) throw logError;

        const loadedRows = (logData ?? []) as AuditLogRow[];
        setRows(loadedRows);

        const idSet = new Set<string>();
        for (const row of loadedRows) {
          if (row.actor_id) idSet.add(row.actor_id);
          if (row.target_id) idSet.add(row.target_id);
        }

        if (idSet.size > 0) {
          const { data: profileData } = await supabase
            .from("profiles")
            .select("id, member_code, full_name, role, domain")
            .in("id", Array.from(idSet));

          if (!active) return;
          const map: Record<string, NameSnippet> = {};
          for (const p of (profileData ?? []) as NameSnippet[]) {
            map[p.id] = p;
          }
          setNameMap(map);
        } else {
          setNameMap({});
        }

        setError(null);
      } catch (err) {
        if (!active) return;
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" &&
                err !== null &&
                "message" in err &&
                typeof (err as { message?: unknown }).message === "string"
              ? (err as { message: string }).message
              : "Could not load audit log.";
        setError(message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [configured, userId, viewerStatus, isCore, reloadToken]);

  const isLoading =
    configured &&
    (authLoading ||
      (Boolean(userId) && viewerStatus === "active" && isCore && loading));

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
        !isCore && (
          <AccessDeniedCard
            title="Core team only"
            message="The club audit log is visible only to the President, Vice President, Secretary, and Treasurer."
          />
        )}

      {isLoading && (
        <div className="space-y-3" aria-label="Loading audit log">
          <div className="h-20 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-72 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
        </div>
      )}

      {configured &&
        !isLoading &&
        !authError &&
        userId &&
        viewerStatus === "active" &&
        isCore && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
                  Audit log
                </h1>
                <p className="mt-0.5 text-sm text-stone-muted">
                  Latest 100 club administration actions.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-surface px-3.5 text-xs font-medium text-stone-text transition hover:border-gold/50"
              >
                Refresh
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
              >
                <p className="font-semibold text-gold">
                  Could not load audit log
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
            ) : rows.length === 0 ? (
              <section className="rounded-2xl border border-stone-border bg-stone-surface p-8 text-center shadow-lg shadow-black/25">
                <h2 className="text-base font-semibold text-stone-text">
                  No audit events yet
                </h2>
                <p className="mx-auto mt-1 max-w-sm text-sm text-stone-muted">
                  Approvals, removals, role updates, and star adjustments will
                  be logged here.
                </p>
              </section>
            ) : (
              <section
                aria-label="Audit log entries"
                className="overflow-hidden rounded-2xl border border-stone-border bg-stone-surface shadow-lg shadow-black/25"
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-stone-border bg-stone-bg/60 text-xs uppercase tracking-wider text-stone-muted">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Action
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Actor
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Target
                        </th>
                        <th scope="col" className="px-4 py-3 font-medium">
                          Time
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-border/70">
                      {rows.map((row) => {
                        const actor = row.actor_id
                          ? nameMap[row.actor_id]
                          : undefined;
                        const target = row.target_id
                          ? nameMap[row.target_id]
                          : undefined;
                        const detailsText = formatDetails(row.detail);

                        return (
                          <tr
                            key={row.id}
                            className="align-top transition hover:bg-stone-surface-elevated/50"
                          >
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 font-mono text-xs text-gold">
                                {row.action}
                              </span>
                              {detailsText && (
                                <p className="mt-1 max-w-xs break-words font-mono text-[11px] text-stone-muted">
                                  {detailsText}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {actor ? (
                                <>
                                  <p className="font-medium text-stone-text">
                                    {actor.full_name}
                                  </p>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-xs text-stone-muted">
                                      {actor.member_code}
                                    </span>
                                    <TeamBadge
                                      role={actor.role}
                                      domain={actor.domain}
                                      className="px-2 py-0 text-[10px]"
                                    />
                                  </div>
                                </>
                              ) : (
                                <span className="text-xs text-stone-muted">
                                  System
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {target ? (
                                <>
                                  <p className="font-medium text-stone-text">
                                    {target.full_name}
                                  </p>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-xs text-gold">
                                      {target.member_code}
                                    </span>
                                    <TeamBadge
                                      role={target.role}
                                      domain={target.domain}
                                      className="px-2 py-0 text-[10px]"
                                    />
                                  </div>
                                </>
                              ) : (
                                <span className="text-xs text-stone-muted">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-stone-muted">
                              {formatSessionDateTime(row.created_at)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
    </AppShell>
  );
}
