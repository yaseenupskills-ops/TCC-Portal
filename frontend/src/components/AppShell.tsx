"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandHeader } from "@/components/BrandHeader";
import { ConfigBanner } from "@/components/ConfigBanner";
import { formatAuthError } from "@/lib/auth-errors";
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

const LEAD_NAV_LINKS: readonly NavItem[] = [
  { href: "/sessions", label: "Sessions", matchPrefix: true },
  { href: "/tasks/manage", label: "Manage tasks", matchPrefix: true },
];

interface AppShellProps {
  children: ReactNode;
  maxWidth?: "md" | "2xl" | "4xl";
  disableLogout?: boolean;
  isLead?: boolean;
}

export function AppShell({
  children,
  maxWidth = "4xl",
  disableLogout = false,
  isLead = false,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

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

  const widthClass =
    maxWidth === "md"
      ? "max-w-md"
      : maxWidth === "2xl"
        ? "max-w-4xl"
        : "max-w-4xl";

  return (
    <div className="min-h-dvh flex-1 px-4 py-5 sm:py-8">
      <div className={`mx-auto w-full ${widthClass} space-y-5`}>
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

          <nav
            aria-label="Primary navigation"
            className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 pb-0.5"
          >
            {(isLead
              ? [...BASE_NAV_LINKS, ...LEAD_NAV_LINKS]
              : BASE_NAV_LINKS
            ).map((item) => {
              const active = item.matchPrefix
                ? pathname === item.href || pathname.startsWith(`${item.href}/`)
                : pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 ${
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

        <main className="space-y-5">{children}</main>
      </div>
    </div>
  );
}
