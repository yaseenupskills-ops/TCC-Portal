"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandHeader } from "@/components/BrandHeader";
import { ConfigBanner } from "@/components/ConfigBanner";
import { formatAuthError } from "@/lib/auth-errors";
import {
  isCore as checkIsCore,
  isManager as checkIsManager,
  type ClubRole,
  type MemberStatus,
} from "@/lib/roles";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

interface NavItem {
  href: string;
  label: string;
  matchPrefix?: boolean;
}

const BASE_NAV_LINKS: readonly NavItem[] = [
  { href: "/profile", label: "Profile" },
  { href: "/upload", label: "Upload" },
  { href: "/uploads", label: "My uploads" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/attendance", label: "Attendance" },
  { href: "/tasks", label: "Tasks", matchPrefix: false },
];

const MANAGER_NAV_LINKS: readonly NavItem[] = [
  { href: "/members", label: "Members", matchPrefix: true },
  { href: "/review", label: "Review", matchPrefix: true },
  { href: "/sessions", label: "Sessions", matchPrefix: true },
  { href: "/tasks/manage", label: "Manage tasks", matchPrefix: true },
];

const CORE_NAV_LINKS: readonly NavItem[] = [
  { href: "/audit", label: "Audit", matchPrefix: true },
];

export interface AppShellViewer {
  role?: ClubRole | null;
  status?: MemberStatus | null;
  isCore?: boolean;
  isManager?: boolean;
  refresh?: () => void;
}

interface AppShellProps {
  children: ReactNode;
  maxWidth?: "md" | "2xl" | "4xl";
  disableLogout?: boolean;
  viewer?: AppShellViewer;
}

export function AppShell({
  children,
  disableLogout = false,
  viewer,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const status = viewer?.status ?? null;
  const isManager = viewer?.isManager ?? checkIsManager(viewer?.role);
  const isCore = viewer?.isCore ?? checkIsCore(viewer?.role);
  const isBlocked = status === "pending" || status === "removed";

  async function handleLogout() {
    if (!configured) return;
    setLoggingOut(true);
    setLogoutError(null);

    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.signOut();
      if (error) {
        setLogoutError(formatAuthError(error));
        setLoggingOut(false);
        return;
      }
      router.replace("/login");
    } catch (err) {
      setLogoutError(formatAuthError(err));
      setLoggingOut(false);
    }
  }

  const normalizedPath =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;

  const navItems: readonly NavItem[] = [
    ...BASE_NAV_LINKS,
    ...(isManager ? MANAGER_NAV_LINKS : []),
    ...(isCore ? CORE_NAV_LINKS : []),
  ];

  return (
    <div className="min-h-dvh flex-1 px-4 py-5 sm:py-8">
      <div className="mx-auto w-full max-w-4xl space-y-5">
        <header className="space-y-4 border-b border-stone-border/80 pb-4">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/profile"
              className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
            >
              <BrandHeader compact />
            </Link>

            {configured && (
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut || disableLogout}
                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-stone-border bg-stone-surface px-3.5 text-sm font-medium text-stone-text transition hover:border-vermilion/70 hover:bg-vermilion/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            )}
          </div>

          {!isBlocked && (
            <nav
              aria-label="Primary navigation"
              className="flex flex-wrap items-center gap-1.5"
            >
              {navItems.map((item) => {
                const active = item.matchPrefix
                  ? normalizedPath === item.href ||
                    normalizedPath.startsWith(`${item.href}/`)
                  : normalizedPath === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg px-3 text-sm font-medium whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 ${
                      active
                        ? "border border-gold/40 bg-vermilion/25 text-gold"
                        : "border border-transparent text-stone-muted hover:bg-stone-surface hover:text-stone-text"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}

          {logoutError && (
            <p
              role="alert"
              className="rounded-lg border border-vermilion/60 bg-vermilion/15 px-3 py-2 text-xs text-stone-text"
            >
              {logoutError}
            </p>
          )}
        </header>

        {!configured && <ConfigBanner />}

        <main className="space-y-5">
          {status === "pending" ? (
            <section
              role="status"
              className="mx-auto max-w-md rounded-2xl border border-gold/50 bg-stone-surface p-7 text-center shadow-lg shadow-black/25"
            >
              <div
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-gold/50 bg-gold/15 text-gold"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </div>
              <h1 className="mt-4 text-xl font-semibold text-stone-text">
                Waiting for approval
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-stone-muted">
                Your account has been created and is waiting for your team lead
                or the club core team to approve it. Check back soon!
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                {viewer?.refresh && (
                  <button
                    type="button"
                    onClick={viewer.refresh}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl bg-vermilion px-4 text-sm font-semibold text-stone-text transition hover:bg-vermilion-hover"
                  >
                    Check again
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-stone-border bg-stone-bg px-4 text-sm font-medium text-stone-text transition hover:border-gold/50"
                >
                  {loggingOut ? "Logging out..." : "Log out"}
                </button>
              </div>
            </section>
          ) : status === "removed" ? (
            <section
              role="alert"
              className="mx-auto max-w-md rounded-2xl border border-vermilion/70 bg-stone-surface p-7 text-center shadow-lg shadow-black/25"
            >
              <div
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-vermilion/70 bg-vermilion/20 text-red-200"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M15 9l-6 6" />
                  <path d="M9 9l6 6" />
                </svg>
              </div>
              <h1 className="mt-4 text-xl font-semibold text-stone-text">
                Access removed
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-stone-muted">
                Your access has been removed. Contact the club core team.
              </p>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl border border-stone-border bg-stone-bg px-5 text-sm font-medium text-stone-text transition hover:border-vermilion/70"
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            </section>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
