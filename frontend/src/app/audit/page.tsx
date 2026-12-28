"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, RefreshCw, ScrollText } from "lucide-react";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { AppShell } from "@/components/AppShell";
import { TeamBadge } from "@/components/TeamBadge";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  Skeleton,
} from "@/components/ui";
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

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollTop, setCanScrollTop] = useState(false);
  const [canScrollBottom, setCanScrollBottom] = useState(false);

  const updateScrollFades = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      setCanScrollTop(false);
      setCanScrollBottom(false);
      return;
    }
    const { scrollTop, clientHeight, scrollHeight } = el;
    setCanScrollTop(scrollTop > 2);
    setCanScrollBottom(scrollTop + clientHeight < scrollHeight - 2);
  }, []);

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

  useEffect(() => {
    const rafId = window.requestAnimationFrame(updateScrollFades);
    const el = scrollRef.current;

    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateScrollFades);
      observer.observe(el);
    }

    window.addEventListener("resize", updateScrollFades);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("resize", updateScrollFades);
    };
  }, [rows, loading, updateScrollFades]);

  const isLoading =
    configured &&
    (authLoading ||
      (Boolean(userId) && viewerStatus === "active" && isCore && loading));

  return (
    <AppShell disableLogout={authLoading} viewer={viewer}>
      {configured && !authLoading && authError && (
        <Card accentColor="var(--danger)">
          <CardContent className="flex flex-col items-start gap-2 p-6">
            <div className="flex items-center gap-2 text-danger-text">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h2 className="font-heading text-base font-bold text-text-primary">
                Could not verify access
              </h2>
            </div>
            <p className="text-sm text-text-secondary">{authError}</p>
          </CardContent>
        </Card>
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
        <div className="space-y-4" aria-label="Loading audit log">
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-8 w-40 rounded-xl" />
              <Skeleton className="h-4 w-64 rounded-lg" />
            </div>
            <Skeleton className="h-10 w-24 rounded-[14px]" />
          </div>
          <Skeleton className="h-[calc(100dvh-19.5rem)] lg:h-[calc(100dvh-14.5rem)] rounded-[20px]" />
        </div>
      )}

      {configured &&
        !isLoading &&
        !authError &&
        userId &&
        viewerStatus === "active" &&
        isCore && (
          <div className="flex flex-col gap-4">
            {/* Fixed page title + Refresh above scroll region */}
            <PageHeader
              italicAccent="Club"
              title="Audit log"
              subtitle="Latest 100 club administration actions."
              actions={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleRetry}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Refresh
                </Button>
              }
            />

            {error ? (
              <Card accentColor="var(--danger)">
                <CardContent className="flex flex-col items-start gap-3 p-6">
                  <div className="flex items-center gap-2 text-danger-text">
                    <AlertCircle className="h-5 w-5" aria-hidden="true" />
                    <h2 className="font-heading text-base font-bold text-text-primary">
                      Could not load audit log
                    </h2>
                  </div>
                  <p className="text-sm text-text-secondary">{error}</p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleRetry}
                  >
                    Try again
                  </Button>
                </CardContent>
              </Card>
            ) : rows.length === 0 ? (
              <EmptyState
                icon={ScrollText}
                title="No audit events yet"
                description="Approvals, removals, role updates, and star adjustments will be logged here."
              />
            ) : (
              <Card
                aria-label="Audit log entries"
                className="relative overflow-hidden"
              >
                {/* Top scroll fade (offset below sticky thead on md+) */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-6 bg-gradient-to-b from-surface-1 to-transparent transition-opacity duration-200 md:top-[42px] ${
                    canScrollTop ? "opacity-100" : "opacity-0"
                  }`}
                />

                {/* Bounded internal scroll container */}
                <div
                  ref={scrollRef}
                  onScroll={updateScrollFades}
                  tabIndex={0}
                  aria-label="Scrollable audit log"
                  className="audit-scrollbar max-h-[calc(100dvh-19.5rem)] overflow-y-auto overflow-x-auto overscroll-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--focus-ring)] lg:max-h-[calc(100dvh-14.5rem)]"
                >
                  {/* Desktop table with sticky header */}
                  <table className="hidden w-full text-left text-sm md:table">
                    <thead className="sticky top-0 z-10 border-b-2 border-border-stone bg-surface-2 font-heading text-xs font-bold uppercase tracking-wider text-text-secondary">
                      <tr>
                        <th scope="col" className="px-4 py-3">
                          Action
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Actor
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Target
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Time
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-border-stone">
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
                            className="align-top transition-colors hover:bg-surface-2/60"
                          >
                            <td className="px-4 py-3.5">
                              <Badge variant="gold-outline" className="font-mono text-[11px]">
                                {row.action}
                              </Badge>
                              {detailsText && (
                                <p className="mt-1.5 max-w-xs break-words font-mono text-[11px] text-text-muted">
                                  {detailsText}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              {actor ? (
                                <>
                                  <p className="font-heading text-sm font-bold text-text-primary">
                                    {actor.full_name}
                                  </p>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-xs text-text-muted">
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
                                <span className="text-xs text-text-muted">
                                  System
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              {target ? (
                                <>
                                  <p className="font-heading text-sm font-bold text-text-primary">
                                    {target.full_name}
                                  </p>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-xs text-gold-text">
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
                                <span className="text-xs text-text-muted">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-text-muted tabular-nums">
                              {formatSessionDateTime(row.created_at)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Mobile stacked cards inside the same scroll container */}
                  <ul
                    className="divide-y-2 divide-border-stone md:hidden"
                    aria-label="Audit log entries"
                  >
                    {rows.map((row) => {
                      const actor = row.actor_id
                        ? nameMap[row.actor_id]
                        : undefined;
                      const target = row.target_id
                        ? nameMap[row.target_id]
                        : undefined;
                      const detailsText = formatDetails(row.detail);

                      return (
                        <li key={row.id} className="space-y-2.5 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <Badge variant="gold-outline" className="font-mono text-[11px]">
                              {row.action}
                            </Badge>
                            <span className="font-mono text-[11px] text-text-muted tabular-nums">
                              {formatSessionDateTime(row.created_at)}
                            </span>
                          </div>

                          {detailsText && (
                            <p className="break-words rounded-xl bg-surface-2 px-3 py-2 font-mono text-[11px] text-text-secondary">
                              {detailsText}
                            </p>
                          )}

                          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                            <div>
                              <p className="font-heading text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                Actor
                              </p>
                              {actor ? (
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                  <span className="font-heading font-bold text-text-primary">
                                    {actor.full_name}
                                  </span>
                                  <span className="font-mono text-[11px] text-text-muted">
                                    {actor.member_code}
                                  </span>
                                  <TeamBadge
                                    role={actor.role}
                                    domain={actor.domain}
                                    className="px-2 py-0 text-[10px]"
                                  />
                                </div>
                              ) : (
                                <span className="text-text-muted">System</span>
                              )}
                            </div>

                            <div>
                              <p className="font-heading text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                Target
                              </p>
                              {target ? (
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                  <span className="font-heading font-bold text-text-primary">
                                    {target.full_name}
                                  </span>
                                  <span className="font-mono text-[11px] text-gold-text">
                                    {target.member_code}
                                  </span>
                                  <TeamBadge
                                    role={target.role}
                                    domain={target.domain}
                                    className="px-2 py-0 text-[10px]"
                                  />
                                </div>
                              ) : (
                                <span className="text-text-muted">—</span>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Bottom scroll fade */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 h-7 bg-gradient-to-t from-surface-1 to-transparent transition-opacity duration-200 ${
                    canScrollBottom ? "opacity-100" : "opacity-0"
                  }`}
                />
              </Card>
            )}
          </div>
        )}
    </AppShell>
  );
}
