"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarCheck,
  CheckSquare,
  ClipboardCheck,
  Clock,
  FolderOpen,
  Home,
  LayoutList,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  ScrollText,
  Settings,
  ShieldX,
  Trophy,
  Upload,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { BrandHeader } from "@/components/BrandHeader";
import { ConfigBanner } from "@/components/ConfigBanner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/dialog";
import { formatAuthError } from "@/lib/auth-errors";
import {
  isCore as checkIsCore,
  isManager as checkIsManager,
  type ClubRole,
  type MemberStatus,
} from "@/lib/roles";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  matchPrefix?: boolean;
}

const MEMBER_LINKS: readonly NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/upload", label: "Upload", icon: Upload },
  { href: "/uploads", label: "My uploads", icon: FolderOpen },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/tasks", label: "Tasks", icon: CheckSquare, matchPrefix: false },
];

const MANAGE_LINKS: readonly NavItem[] = [
  { href: "/members", label: "Members", icon: Users, matchPrefix: true },
  { href: "/review", label: "Review", icon: ClipboardCheck, matchPrefix: true },
  { href: "/sessions", label: "Sessions", icon: QrCode, matchPrefix: true },
  {
    href: "/tasks/manage",
    label: "Manage tasks",
    icon: LayoutList,
    matchPrefix: true,
  },
];

const CLUB_LINKS: readonly NavItem[] = [
  { href: "/audit", label: "Audit", icon: ScrollText, matchPrefix: true },
];

const MOBILE_PRIMARY_LINKS: readonly NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/upload", label: "Upload", icon: Upload },
  { href: "/tasks", label: "Tasks", icon: CheckSquare, matchPrefix: false },
  { href: "/profile", label: "Profile", icon: User },
];

export interface AppShellViewer {
  fullName?: string | null;
  memberCode?: string | null;
  role?: ClubRole | null;
  domain?: string | null;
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

function isLinkActive(normalizedPath: string, item: NavItem): boolean {
  if (item.href === "/") {
    return normalizedPath === "/";
  }
  return item.matchPrefix
    ? normalizedPath === item.href || normalizedPath.startsWith(`${item.href}/`)
    : normalizedPath === item.href;
}

export function AppShell({
  children,
  disableLogout = false,
  viewer,
}: AppShellProps) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const normalizedPath =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;

  const status = viewer?.status ?? null;
  const isManager = viewer?.isManager ?? checkIsManager(viewer?.role);
  const isCore = viewer?.isCore ?? checkIsCore(viewer?.role);
  const displayName = viewer?.fullName || "TCC Member";

  async function handleLogout() {
    if (!configured) return;
    setLoggingOut(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast.error(formatAuthError(error));
        setLoggingOut(false);
        return;
      }
      setMoreOpen(false);
      router.replace("/login");
    } catch (err) {
      toast.error(formatAuthError(err));
      setLoggingOut(false);
    }
  }

  // Polished split-layout status screens for pending / removed members
  if (status === "pending") {
    return (
      <AuthSplitLayout>
        <Card accentColor="var(--warning)" elevation={2}>
          <CardContent className="p-7 text-center sm:p-8">
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-warning-border bg-warning-soft text-warning-text"
              aria-hidden="true"
            >
              <Clock className="h-5 w-5" />
            </div>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight text-text-primary">
              Waiting for approval
            </h1>
            <p className="mt-2 font-display text-lg italic text-gold">
              Your seat is being prepared
            </p>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              Your account is created and awaiting review from your team lead or
              the club core team. Once approved, you will have full access to
              the portal.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              {viewer?.refresh && (
                <Button onClick={viewer.refresh} variant="primary">
                  Check again
                </Button>
              )}
              <Button
                onClick={handleLogout}
                variant="secondary"
                loading={loggingOut}
              >
                Log out
              </Button>
            </div>
          </CardContent>
        </Card>
      </AuthSplitLayout>
    );
  }

  if (status === "removed") {
    return (
      <AuthSplitLayout>
        <Card accentColor="var(--danger)" elevation={2}>
          <CardContent className="p-7 text-center sm:p-8">
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-danger-border bg-danger-soft text-danger-text"
              aria-hidden="true"
            >
              <ShieldX className="h-5 w-5" />
            </div>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight text-text-primary">
              Access removed
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              Your access has been removed. Contact the club core team.
            </p>
            <div className="mt-6 flex justify-center">
              <Button
                onClick={handleLogout}
                variant="secondary"
                loading={loggingOut}
              >
                Log out
              </Button>
            </div>
          </CardContent>
        </Card>
      </AuthSplitLayout>
    );
  }

  const navGroups: { label: string; items: readonly NavItem[] }[] = [
    { label: "Member", items: MEMBER_LINKS },
    ...(isManager ? [{ label: "Manage", items: MANAGE_LINKS }] : []),
    ...(isCore ? [{ label: "Club", items: CLUB_LINKS }] : []),
  ];

  const mobileMoreGroups: { label: string; items: readonly NavItem[] }[] = [
    {
      label: "Member",
      items: MEMBER_LINKS.filter(
        (item) =>
          !MOBILE_PRIMARY_LINKS.some((primary) => primary.href === item.href),
      ),
    },
    ...(isManager ? [{ label: "Manage", items: MANAGE_LINKS }] : []),
    ...(isCore ? [{ label: "Club", items: CLUB_LINKS }] : []),
  ];

  const moreActive = mobileMoreGroups.some((group) =>
    group.items.some((item) => isLinkActive(normalizedPath, item)),
  );

  return (
    <div className="flex min-h-dvh flex-1 bg-bg-app">
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border-stone bg-surface-1 transition-[width] duration-200 lg:flex",
          collapsed ? "w-[76px]" : "w-[248px]",
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-border-stone px-4",
            collapsed ? "justify-center" : "justify-between gap-2",
          )}
        >
          <Link
            href="/"
            className="min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
          >
            <BrandHeader compact collapsed={collapsed} />
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-text-primary"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-widest text-text-muted">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isLinkActive(normalizedPath, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center rounded-xl text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60",
                      collapsed ? "justify-center px-0" : "gap-3 px-3",
                      active
                        ? "border border-gold-border bg-surface-3 text-gold-text"
                        : "border border-transparent text-text-secondary hover:bg-surface-2 hover:text-text-primary",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0",
                        active ? "text-gold-text" : "text-text-muted",
                      )}
                      aria-hidden="true"
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar bottom user card */}
        <div className="space-y-2.5 border-t border-border-stone p-3">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <ThemeToggle compact />
              <Link
                href="/settings"
                title="Settings"
                aria-label="Account settings"
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
                  normalizedPath === "/settings"
                    ? "border-gold-border bg-surface-3 text-gold-text"
                    : "border-transparent text-text-muted hover:bg-surface-2 hover:text-text-primary",
                )}
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/profile" title={displayName} aria-label="View profile">
                <Avatar
                  name={displayName}
                  domain={viewer?.domain}
                  role={viewer?.role}
                  size="sm"
                />
              </Link>
              {configured && (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut || disableLogout}
                  aria-label="Log out"
                  title="Log out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-2 hover:text-text-primary disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <>
              <ThemeToggle />
              <div className="space-y-2.5 rounded-xl border border-border-stone bg-surface-2/70 p-3">
                <Link
                  href="/profile"
                  className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                >
                  <Avatar
                    name={displayName}
                    domain={viewer?.domain}
                    role={viewer?.role}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text-primary">
                      {displayName}
                    </p>
                    {viewer?.role && (
                      <div className="mt-1">
                        <RoleBadge
                          role={viewer.role}
                          className="px-2 py-0 text-[10px]"
                        />
                      </div>
                    )}
                  </div>
                </Link>
                <div className="space-y-1.5">
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "w-full justify-start border",
                      normalizedPath === "/settings"
                        ? "border-gold-border bg-surface-3 text-gold-text"
                        : "border-border-stone text-text-secondary hover:text-text-primary",
                    )}
                  >
                    <Link href="/settings">
                      <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                      Settings
                    </Link>
                  </Button>
                  {configured && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleLogout}
                      loading={loggingOut}
                      disabled={disableLogout}
                      className="w-full justify-start border border-border-stone text-text-secondary hover:border-danger-border hover:bg-danger-soft hover:text-danger-text"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Log out
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border-stone bg-surface-1/95 px-4 backdrop-blur-sm lg:hidden">
          <Link
            href="/"
            className="min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
          >
            <BrandHeader compact />
          </Link>
          <Link href="/profile" aria-label="My profile">
            <Avatar
              name={displayName}
              domain={viewer?.domain}
              role={viewer?.role}
              size="sm"
            />
          </Link>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-10 lg:pt-8">
          <div className="animate-page-in space-y-6">
            {!configured && <ConfigBanner />}
            {children}
          </div>
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border-stone bg-surface-1/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden"
      >
        {MOBILE_PRIMARY_LINKS.map((item) => {
          const Icon = item.icon;
          const active = isLinkActive(normalizedPath, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/60",
                active ? "text-gold" : "text-text-muted hover:text-text-primary",
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="More navigation links"
              className={cn(
                "flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/60",
                moreActive
                  ? "text-gold"
                  : "text-text-muted hover:text-text-primary",
              )}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
              <span>More</span>
            </button>
          </SheetTrigger>
          <SheetContent side="bottom">
            <div className="mb-4 flex items-center gap-3 border-b border-border-stone pb-4">
              <Avatar
                name={displayName}
                domain={viewer?.domain}
                role={viewer?.role}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <SheetTitle className="truncate text-base">
                  {displayName}
                </SheetTitle>
                <SheetDescription className="mt-1">
                  {viewer?.role && <RoleBadge role={viewer.role} />}
                </SheetDescription>
              </div>
            </div>

            <div className="space-y-5">
              {mobileMoreGroups.map((group) => (
                <div key={group.label} className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-widest text-text-muted">
                    {group.label}
                  </p>
                  <div className="grid grid-cols-1 gap-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isLinkActive(normalizedPath, item);
                      return (
                        <SheetClose asChild key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                              active
                                ? "border border-gold/30 bg-surface-3 text-gold"
                                : "text-text-secondary hover:bg-surface-2 hover:text-text-primary",
                            )}
                          >
                            <Icon
                              className={cn(
                                "h-4 w-4 shrink-0",
                                active ? "text-gold" : "text-text-muted",
                              )}
                              aria-hidden="true"
                            />
                            <span>{item.label}</span>
                          </Link>
                        </SheetClose>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="space-y-2 border-t border-border-stone pt-3">
                <p className="px-1 text-[11px] font-semibold uppercase tracking-widest text-text-muted">
                  Account
                </p>
                <SheetClose asChild>
                  <Link
                    href="/settings"
                    aria-current={normalizedPath === "/settings" ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                      normalizedPath === "/settings"
                        ? "border border-gold-border bg-surface-3 text-gold-text"
                        : "text-text-secondary hover:bg-surface-2 hover:text-text-primary",
                    )}
                  >
                    <Settings
                      className={cn(
                        "h-4 w-4 shrink-0",
                        normalizedPath === "/settings"
                          ? "text-gold-text"
                          : "text-text-muted",
                      )}
                      aria-hidden="true"
                    />
                    <span>Settings</span>
                  </Link>
                </SheetClose>
                <p className="px-1 pt-2 text-[11px] font-semibold uppercase tracking-widest text-text-muted">
                  Theme
                </p>
                <ThemeToggle />
              </div>

              {configured && (
                <div className="border-t border-border-stone pt-3">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleLogout}
                    loading={loggingOut}
                    className="w-full"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Log out
                  </Button>
                </div>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </nav>
    </div>
  );
}
