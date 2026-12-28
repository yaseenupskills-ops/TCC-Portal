"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AccessDeniedCard } from "@/components/AccessDeniedCard";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui";
import {
  formatAttendanceError,
  formatScanTime,
  formatSessionDateTime,
  isCameraPermissionError,
  isSessionUpcoming,
  normalizeMemberCode,
  unwrapProfileEmbed,
} from "@/lib/attendance";
import { formatDomainLabel } from "@/lib/domains";
import {
  getSupabaseClient,
  type AttendanceProfileSnippet,
  type MarkAttendanceResult,
  type SessionAttendeeRow,
  type SessionItem,
} from "@/lib/supabase";
import { useViewer } from "@/lib/use-auth-session";

const SCAN_COOLDOWN_MS = 3000;
const QR_READER_ELEMENT_ID = "tcc-qr-reader";

interface ScanBanner {
  status: MarkAttendanceResult | "error";
  code: string;
  message: string;
  memberName?: string;
}

type Html5QrcodeInstance = {
  isScanning?: boolean;
  start: (
    cameraConfig: { facingMode: string },
    config: {
      fps: number;
      qrbox: { width: number; height: number };
      aspectRatio?: number;
    },
    onSuccess: (decodedText: string) => void,
    onError: () => void,
  ) => Promise<null>;
  stop: () => Promise<void>;
  clear: () => void;
};

function getBannerStyles(status: ScanBanner["status"]): string {
  switch (status) {
    case "marked":
      return "border-success-border bg-success-soft text-success-text";
    case "already_marked":
      return "border-gold/60 bg-gold/15 text-stone-text";
    default:
      return "border-vermilion/70 bg-vermilion/20 text-stone-text";
  }
}

function SessionScanContent() {
  const params = useParams<{ id: string }>();
  const sessionId = typeof params?.id === "string" ? params.id : "";

  const viewer = useViewer();
  const {
    configured,
    userId,
    isManager,
    canManageDomain,
    status: viewerStatus,
    loading: authLoading,
    error: authError,
  } = viewer;

  const [session, setSession] = useState<SessionItem | null>(null);
  const [attendees, setAttendees] = useState<SessionAttendeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [nowMs, setNowMs] = useState(0);

  const [cameraActive, setCameraActive] = useState(true);
  const [cameraState, setCameraState] = useState<
    "idle" | "starting" | "running" | "denied" | "error"
  >("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraAttempt, setCameraAttempt] = useState(0);

  const [manualCode, setManualCode] = useState("");
  const [processing, setProcessing] = useState(false);
  const [banner, setBanner] = useState<ScanBanner | null>(null);
  const [reopening, setReopening] = useState(false);

  const recentScansRef = useRef<Map<string, number>>(new Map());
  const inFlightCodesRef = useRef<Set<string>>(new Set());
  const scannerRef = useRef<Html5QrcodeInstance | null>(null);

  const handleRetryPage = useCallback(() => {
    setLoading(true);
    setPageError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (
      !configured ||
      !userId ||
      viewerStatus !== "active" ||
      !isManager ||
      !sessionId
    ) {
      return;
    }

    let active = true;
    const supabase = getSupabaseClient();

    async function loadSessionAndAttendees() {
      try {
        const [sessionRes, attendanceRes] = await Promise.all([
          supabase
            .from("sessions")
            .select("id, title, domain, starts_at, is_open, created_by")
            .eq("id", sessionId)
            .maybeSingle(),
          supabase
            .from("attendance")
            .select(
              "id, scanned_at, profiles!attendance_member_id_fkey(id, member_code, full_name, domain)",
            )
            .eq("session_id", sessionId)
            .order("scanned_at", { ascending: false }),
        ]);

        if (!active) return;
        setNowMs(Date.now());

        if (sessionRes.error) {
          throw sessionRes.error;
        }
        if (!sessionRes.data) {
          setPageError("Session not found.");
          setSession(null);
          return;
        }

        const loadedSession = sessionRes.data as SessionItem;
        setSession(loadedSession);

        if (!canManageDomain(loadedSession.domain)) {
          setPageError("This session belongs to another team.");
          return;
        }

        if (attendanceRes.error) {
          throw attendanceRes.error;
        }

        const mapped: SessionAttendeeRow[] = (attendanceRes.data ?? []).map(
          (row) => ({
            id: row.id as string,
            scanned_at: row.scanned_at as string,
            profile: unwrapProfileEmbed(
              (row as { profiles?: unknown }).profiles,
            ),
          }),
        );
        setAttendees(mapped);
        setPageError(null);
      } catch (err) {
        if (active) setPageError(formatAttendanceError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSessionAndAttendees();

    return () => {
      active = false;
    };
  }, [
    configured,
    userId,
    viewerStatus,
    isManager,
    canManageDomain,
    sessionId,
    reloadToken,
  ]);

  const submitMemberCode = useCallback(
    async (rawCode: string, source: "camera" | "manual") => {
      const normalized = normalizeMemberCode(rawCode);
      if (!normalized || !sessionId) return;

      const now = Date.now();
      const lastScanAt = recentScansRef.current.get(normalized);
      if (
        source === "camera" &&
        lastScanAt !== undefined &&
        now - lastScanAt < SCAN_COOLDOWN_MS
      ) {
        return;
      }

      if (inFlightCodesRef.current.has(normalized)) {
        return;
      }

      recentScansRef.current.set(normalized, now);
      inFlightCodesRef.current.add(normalized);
      setProcessing(true);

      try {
        const supabase = getSupabaseClient();
        const { data, error: rpcError } = await supabase.rpc(
          "mark_attendance",
          {
            p_session_id: sessionId,
            p_member_code: normalized,
          },
        );

        if (rpcError) {
          throw rpcError;
        }

        const result = data as MarkAttendanceResult;

        if (result === "marked") {
          const { data: profileData } = await supabase
            .from("profiles")
            .select("id, member_code, full_name, domain")
            .eq("member_code", normalized)
            .maybeSingle();

          const memberProfile: AttendanceProfileSnippet = profileData
            ? {
                id: profileData.id as string,
                member_code: profileData.member_code as string,
                full_name: profileData.full_name as string,
                domain: (profileData.domain as string | null) ?? null,
              }
            : {
                member_code: normalized,
                full_name: normalized,
                domain: null,
              };

          if (typeof navigator !== "undefined" && "vibrate" in navigator) {
            try {
              navigator.vibrate(80);
            } catch {
              // Ignore unsupported vibration failures
            }
          }

          setBanner({
            status: "marked",
            code: normalized,
            memberName: memberProfile.full_name,
            message: `Marked present: ${memberProfile.full_name} (${normalized})`,
          });

          setAttendees((prev) => {
            if (
              prev.some(
                (item) => item.profile?.member_code === memberProfile.member_code,
              )
            ) {
              return prev;
            }
            return [
              {
                id: `${normalized}-${Date.now()}`,
                scanned_at: new Date().toISOString(),
                profile: memberProfile,
              },
              ...prev,
            ];
          });

          if (source === "manual") {
            setManualCode("");
          }
        } else if (result === "already_marked") {
          setBanner({
            status: "already_marked",
            code: normalized,
            message: `${normalized} is already marked present in this session.`,
          });
        } else if (result === "member_not_found") {
          setBanner({
            status: "member_not_found",
            code: normalized,
            message: `No member found with ID "${normalized}".`,
          });
        } else if (result === "wrong_domain") {
          setBanner({
            status: "wrong_domain",
            code: normalized,
            message: "This member is not in this team",
          });
        } else if (result === "session_closed") {
          setBanner({
            status: "session_closed",
            code: normalized,
            message: "This session is closed. Reopen it to mark attendance.",
          });
          setSession((prev) => (prev ? { ...prev, is_open: false } : prev));
        } else if (result === "session_not_found") {
          setBanner({
            status: "session_not_found",
            code: normalized,
            message: "Session not found.",
          });
        } else {
          setBanner({
            status: "error",
            code: normalized,
            message: `Unexpected result: ${String(result)}`,
          });
        }
      } catch (err) {
        setBanner({
          status: "error",
          code: normalized,
          message: formatAttendanceError(err),
        });
      } finally {
        inFlightCodesRef.current.delete(normalized);
        setProcessing(false);
      }
    },
    [sessionId],
  );

  // Client-only dynamic import of html5-qrcode.
  useEffect(() => {
    if (
      !configured ||
      !userId ||
      viewerStatus !== "active" ||
      !isManager ||
      !session ||
      !session.is_open ||
      !canManageDomain(session.domain)
    ) {
      return;
    }
    if (!cameraActive) {
      return;
    }

    let disposed = false;

    async function startScanner() {
      const container = document.getElementById(QR_READER_ELEMENT_ID);
      if (!container) return;

      setCameraState("starting");
      setCameraError(null);

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (disposed) return;

        const instance = new Html5Qrcode(
          QR_READER_ELEMENT_ID,
        ) as unknown as Html5QrcodeInstance;
        scannerRef.current = instance;

        await instance.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 220, height: 220 },
          },
          (decodedText) => {
            if (!disposed) {
              void submitMemberCode(decodedText, "camera");
            }
          },
          () => {
            // Ignore per-frame decode misses.
          },
        );

        if (disposed) {
          try {
            if (instance.isScanning) {
              await instance.stop();
            }
            instance.clear();
          } catch {
            // Ignore teardown errors
          }
          return;
        }

        setCameraState("running");
      } catch (err) {
        if (disposed) return;
        if (isCameraPermissionError(err)) {
          setCameraState("denied");
          setCameraError(
            "Camera permission was denied. Allow camera access in your browser settings and tap Retry camera, or type the member ID below.",
          );
        } else {
          setCameraState("error");
          setCameraError(
            "Could not start the camera. Make sure no other app is using it and you are on HTTPS or localhost, or use the manual input below.",
          );
        }
      }
    }

    void startScanner();

    return () => {
      disposed = true;
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        Promise.resolve()
          .then(async () => {
            if (instance.isScanning) {
              await instance.stop();
            }
            instance.clear();
          })
          .catch(() => {
            // Ignore teardown errors if scanner never finished starting.
          });
      }
    };
  }, [
    configured,
    userId,
    viewerStatus,
    isManager,
    canManageDomain,
    session,
    cameraActive,
    cameraAttempt,
    submitMemberCode,
  ]);

  function handleStopCamera() {
    setCameraActive(false);
    setCameraState("idle");
    setCameraError(null);
  }

  function handleStartCamera() {
    setCameraActive(true);
    setCameraError(null);
    setCameraAttempt((prev) => prev + 1);
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeMemberCode(manualCode);
    if (!normalized) {
      setBanner({
        status: "error",
        code: "",
        message: "Please enter a member code (for example, TCC-2026-001).",
      });
      return;
    }
    void submitMemberCode(normalized, "manual");
  }

  async function handleReopenSession() {
    if (!session) return;
    setReopening(true);
    try {
      const supabase = getSupabaseClient();
      const { error: updateError } = await supabase
        .from("sessions")
        .update({ is_open: true })
        .eq("id", session.id);

      if (updateError) {
        throw updateError;
      }

      setSession({ ...session, is_open: true });
      setBanner(null);
      setCameraActive(true);
      setCameraAttempt((prev) => prev + 1);
    } catch (err) {
      setBanner({
        status: "error",
        code: "",
        message: formatAttendanceError(err),
      });
    } finally {
      setReopening(false);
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
        <div className="space-y-4" aria-label="Loading scanner">
          <div className="h-20 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          <div className="h-72 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
        </div>
      )}

      {configured &&
        !isLoading &&
        !authError &&
        userId &&
        viewerStatus === "active" &&
        isManager && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                href="/sessions"
                className="text-xs font-medium text-gold hover:underline"
              >
                ← Back to sessions
              </Link>
              <h1 className="mt-1 break-words text-xl font-semibold tracking-tight text-stone-text sm:text-2xl">
                {session ? session.title : "QR Scanner"}
              </h1>
              {session && (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-teal/60 bg-teal/20 px-2.5 py-0.5 text-xs font-medium text-stone-text">
                    {formatDomainLabel(session.domain, "Club-wide")}
                  </span>
                  {isSessionUpcoming(session.starts_at, nowMs) && (
                    <Badge variant="amber">Upcoming</Badge>
                  )}
                  <span className="text-xs text-stone-muted">
                    {formatSessionDateTime(session.starts_at)}
                  </span>
                </div>
              )}
            </div>

            {session && (
              <div className="flex items-center gap-2">
                <Link
                  href={`/sessions/${session.id}`}
                  className="inline-flex min-h-9 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-3.5 text-xs font-medium text-stone-text transition hover:bg-teal/35"
                >
                  View report
                </Link>
                <div className="rounded-lg border border-stone-border bg-stone-surface px-3 py-1.5 text-center">
                  <span className="font-mono text-sm font-semibold text-gold tabular-nums">
                    {attendees.length}
                  </span>
                  <span className="ml-1 text-xs text-stone-muted">marked</span>
                </div>
              </div>
            )}
          </div>

          {pageError || !session ? (
            <div
              role="alert"
              className="rounded-2xl border border-vermilion/60 bg-vermilion/15 p-5 text-sm text-stone-text"
            >
              <p className="font-semibold text-gold">Could not open scanner</p>
              <p className="mt-1 text-stone-text/90">
                {pageError ?? "Session not found."}
              </p>
              <button
                type="button"
                onClick={handleRetryPage}
                className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-vermilion px-4 text-sm font-medium text-stone-text transition hover:bg-vermilion-hover"
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              {banner && (
                <div
                  role={banner.status === "marked" ? "status" : "alert"}
                  className={`rounded-2xl border px-4 py-3.5 text-sm font-medium shadow-md ${getBannerStyles(
                    banner.status,
                  )}`}
                >
                  <p>{banner.message}</p>
                  {banner.status === "marked" && banner.memberName && (
                    <p className="mt-0.5 text-xs opacity-90">
                      Same code ignored for 3 seconds to prevent double scans.
                    </p>
                  )}
                </div>
              )}

              {!session.is_open ? (
                <section className="rounded-2xl border border-gold/50 bg-stone-surface p-6 text-center shadow-lg shadow-black/25">
                  <h2 className="text-lg font-semibold text-gold">
                    Session is closed
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-sm text-sm text-stone-muted">
                    Scanning is paused because this session is closed. Reopen it
                    to keep marking attendance.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleReopenSession}
                      disabled={reopening}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-vermilion px-5 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover disabled:opacity-60"
                    >
                      {reopening ? "Reopening..." : "Reopen session"}
                    </button>
                    <Link
                      href={`/sessions/${session.id}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-teal/60 bg-teal/20 px-5 text-sm font-medium text-stone-text transition hover:bg-teal/35"
                    >
                      View report
                    </Link>
                  </div>
                </section>
              ) : (
                <>
                  <section
                    aria-label="Camera QR scanner"
                    className="rounded-2xl border border-stone-border bg-stone-surface p-4 shadow-lg shadow-black/25 sm:p-5"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold text-stone-text">
                          Camera scanner
                        </h2>
                        <p className="text-xs text-stone-muted">
                          {cameraState === "running"
                            ? "Point the back camera at a member QR code"
                            : cameraState === "starting"
                              ? "Starting camera..."
                              : cameraState === "denied"
                                ? "Camera permission denied"
                                : "Camera paused"}
                        </p>
                      </div>

                      {cameraActive && cameraState !== "denied" ? (
                        <button
                          type="button"
                          onClick={handleStopCamera}
                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-border bg-stone-bg px-3 text-xs font-medium text-stone-text transition hover:border-vermilion/60"
                        >
                          Stop camera
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleStartCamera}
                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-teal/60 bg-teal/20 px-3 text-xs font-medium text-stone-text transition hover:bg-teal/35"
                        >
                          {cameraState === "denied" || cameraState === "error"
                            ? "Retry camera"
                            : "Start camera"}
                        </button>
                      )}
                    </div>

                    <div className="overflow-hidden rounded-xl border border-stone-border bg-stone-bg">
                      <div
                        id={QR_READER_ELEMENT_ID}
                        className="mx-auto w-full max-w-sm min-h-[240px]"
                      />
                    </div>

                    {cameraError && (
                      <div
                        role="alert"
                        className="mt-3 rounded-xl border border-vermilion/60 bg-vermilion/15 px-3.5 py-2.5 text-xs leading-relaxed text-stone-text"
                      >
                        {cameraError}
                      </div>
                    )}
                  </section>

                  <section
                    aria-labelledby="manual-code-heading"
                    className="rounded-2xl border border-stone-border bg-stone-surface p-4 shadow-lg shadow-black/25 sm:p-5"
                  >
                    <h2
                      id="manual-code-heading"
                      className="text-sm font-semibold text-stone-text"
                    >
                      Manual fallback
                    </h2>
                    <p className="mt-0.5 text-xs text-stone-muted">
                      Type a member ID if the camera cannot read a QR code.
                    </p>

                    <form
                      onSubmit={handleManualSubmit}
                      className="mt-3 flex flex-col gap-2.5 sm:flex-row"
                      noValidate
                    >
                      <label htmlFor="manual-member-code" className="sr-only">
                        Member code
                      </label>
                      <input
                        id="manual-member-code"
                        name="member_code"
                        type="text"
                        value={manualCode}
                        onChange={(event) =>
                          setManualCode(event.target.value.toUpperCase())
                        }
                        placeholder="e.g. TCC-2026-001"
                        autoCapitalize="characters"
                        autoCorrect="off"
                        spellCheck={false}
                        disabled={processing}
                        className="min-h-11 flex-1 rounded-lg border border-stone-border bg-stone-bg px-3.5 font-mono text-sm uppercase text-stone-text placeholder:font-sans placeholder:normal-case placeholder:text-stone-muted/70 transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-vermilion px-5 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {processing ? "Marking..." : "Mark"}
                      </button>
                    </form>
                  </section>
                </>
              )}

              <section
                aria-labelledby="live-list-heading"
                className="rounded-2xl border border-stone-border bg-stone-surface p-4 shadow-lg shadow-black/25 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2
                    id="live-list-heading"
                    className="text-sm font-semibold text-stone-text"
                  >
                    Checked in ({attendees.length})
                  </h2>
                </div>

                {attendees.length === 0 ? (
                  <p className="mt-3 text-sm text-stone-muted">
                    No members checked in yet. Scan a QR code or enter a member
                    ID above.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-stone-border/70">
                    {attendees.map((row) => (
                      <li
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-stone-text">
                            {row.profile?.full_name ?? "Unknown member"}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-gold">
                              {row.profile?.member_code ?? "—"}
                            </span>
                            {row.profile?.domain && (
                              <span className="inline-flex items-center rounded-full border border-teal/50 bg-teal/20 px-2 py-0.5 text-[11px] font-medium text-stone-text">
                                {formatDomainLabel(row.profile.domain)}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-xs text-stone-muted">
                          {formatScanTime(row.scanned_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </>
      )}
    </AppShell>
  );
}

export default function SessionScanPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex-1 px-4 py-8">
          <div className="mx-auto w-full max-w-2xl space-y-4">
            <div className="h-20 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
            <div className="h-72 animate-pulse rounded-2xl border border-stone-border bg-stone-surface" />
          </div>
        </div>
      }
    >
      <SessionScanContent />
    </Suspense>
  );
}
