"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarCheck,
  CheckSquare,
  ClipboardCheck,
  FolderOpen,
  Home,
  LayoutList,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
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
import { Illustration } from "@/components/ui/illustrations";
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
  chipClass: string;
  matchPrefix?: boolean;
}

const MEMBER_LINKS: readonly NavItem[] = [
  {
    href: "/",
    label: "Home",
    icon: Home,
    chipClass: "bg-primary-soft text-primary-text",
  },
  {
    href: "/profile",
    label: "Profile",
    icon: User,
    chipClass: "bg-violet-soft text-violet-ink",
  },
  {
    href: "/upload",
    label: "Upload",
    icon: Upload,
    chipClass: "bg-orange-soft text-orange-ink",
  },
  {
    href: "/uploads",
    label: "My uploads",
    icon: FolderOpen,
    chipClass: "bg-pink-soft text-pink-ink",
  },
  {
    href: "/leaderboard",
    label: "Leaderboard",
    icon: Trophy,
    chipClass: "bg-gold-soft text-gold-text",
  },
  {
    href: "/attendance",
    label: "Attendance",
    icon: CalendarCheck,
    chipClass: "bg-mint-soft text-mint-ink",
  },
  {
    href: "/tasks",
    label: "Tasks",
    icon: CheckSquare,
    chipClass: "bg-blue-soft text-blue-ink",
    matchPrefix: false,
  },
];

const MANAGE_LINKS: readonly NavItem[] = [
  {
    href: "/members",
    label: "Members",
    icon: Users,
    chipClass: "bg-cyan-soft text-cyan-ink",
    matchPrefix: true,
  },
  {
    href: "/review",
    label: "Review",
    icon: ClipboardCheck,
    chipClass: "bg-pink-soft text-pink-ink",
    matchPrefix: true,
  },
  {
    href: "/sessions",
    label: "Sessions",
    icon: QrCode,
    chipClass: "bg-mint-soft text-mint-ink",
    matchPrefix: true,
  },
  {
    href: "/tasks/manage",
    label: "Manage tasks",
    icon: LayoutList,
    chipClass: "bg-violet-soft text-violet-ink",
    matchPrefix: true,
  },
];

const CLUB_LINKS: readonly NavItem[] = [
  {
    href: "/audit",
    label: "Audit",
    icon: ScrollText,
    chipClass: "bg-gold-soft text-gold-text",
    matchPrefix: true,
  },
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

function isLinkActive(normalizedPath: string, item: { href: string; matchPrefix?: boolean }): boolean {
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

  if (status === "pending") {
    return (
      <AuthSplitLayout
        panelColor="gold"
        illustration={<Illustration name="pending-approval" className="h-52 w-56" />}
      >
        <Card accentColor="var(--gold)" elevation={2}>
          <CardContent className="p-7 text-center sm:p-8">
            <div className="mx-auto flex justify-center lg:hidden">
              <Illustration name="pending-approval" className="h-28 w-32" />
            </div>
            <h1 className="mt-3 font-heading text-2xl font-extrabold tracking-tight text-text-primary">
              Waiting for approval
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              Your account is created and waiting for your team lead or the club
              core team to approve it. Check back soon!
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
      <AuthSplitLayout panelColor="violet">
        <Card accentColor="var(--danger)" elevation={2}>
          <CardContent className="p-7 text-center sm:p-8">
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-danger-border bg-danger-soft text-danger-text"
              aria-hidden="true"
            >
              <ShieldX className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-heading text-2xl font-extrabold tracking-tight text-text-primary">
              Access removed
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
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
          !["/", "/upload", "/tasks", "/profile"].includes(item.href),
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
      {/* Desktop collapsible sidebar with coloured icon chips */}
      <aside
        aria-label="Sidebar navigation"
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r-2 border-border-stone bg-surface-1 transition-[width] duration-200 lg:flex",
          collapsed ? "w-[80px]" : "w-[258px]",
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b-2 border-border-stone px-4",
            collapsed ? "justify-center" : "justify-between gap-2",
          )}
        >
          <Link href="/" className="min-w-0 rounded-xl">
            <BrandHeader compact collapsed={collapsed} />
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-text-muted transition hover:bg-surface-2 hover:text-text-primary"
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
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border-2 border-border-stone bg-surface-2 text-text-primary hover:bg-surface-3"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <p className="px-2.5 pb-1 font-heading text-[11px] font-bold uppercase tracking-widest text-text-muted">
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
                      "flex min-h-11 items-center rounded-[14px] font-heading text-sm font-semibold transition-all duration-150",
                      collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
                      active
                        ? "border-2 border-primary-border bg-primary-soft text-primary-text shadow-[0_2px_0_var(--primary-border)]"
                        : "border-2 border-transparent text-text-secondary hover:bg-surface-2 hover:text-text-primary",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]",
                        active
                          ? "bg-primary text-white"
                          : item.chipClass,
                      )}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar bottom user card */}
        <div className="space-y-2.5 border-t-2 border-border-stone p-3">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <ThemeToggle compact />
              <Link
                href="/settings"
                title="Settings"
                aria-label="Account settings"
                className={cn(
                  "inline-flex h-10 w-10 items-center justify-center rounded-[12px] border-2 transition",
                  normalizedPath === "/settings"
                    ? "border-primary-border bg-primary-soft text-primary-text"
                    : "border-border-stone bg-surface-2 text-text-secondary hover:text-text-primary",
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
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border-2 border-border-stone bg-surface-2 text-text-secondary hover:border-danger-border hover:text-danger-text"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <>
              <ThemeToggle />
              <div className="space-y-2.5 rounded-[16px] border-2 border-border-stone bg-surface-2 p-3">
                <Link
                  href="/profile"
                  className="flex items-center gap-2.5 rounded-xl"
                >
                  <Avatar
                    name={displayName}
                    domain={viewer?.domain}
                    role={viewer?.role}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-sm font-bold text-text-primary">
                      {displayName}
                    </p>
                    {viewer?.role && (
                      <div className="mt-0.5">
                        <RoleBadge
                          role={viewer.role}
                          className="px-2 py-0 text-[10px]"
                        />
                      </div>
                    )}
                  </div>
                </Link>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    asChild
                    variant="secondary"
                    size="sm"
                    className={
                      normalizedPath === "/settings"
                        ? "border-primary-border text-primary-text"
                        : undefined
                    }
                  >
                    <Link href="/settings">
                      <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                      Settings
                    </Link>
                  </Button>
                  {configured && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleLogout}
                      loading={loggingOut}
                      disabled={disableLogout}
                      className="hover:border-danger-border hover:bg-danger-soft hover:text-danger-text"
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
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b-2 border-border-stone bg-surface-1 px-4 lg:hidden">
          <Link href="/" className="min-w-0 rounded-xl">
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

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-12 lg:pt-8">
          <div className="animate-page-in space-y-6">
            {!configured && <ConfigBanner />}
            {children}
          </div>
        </main>
      </div>

      {/* Mobile bottom nav: pill active indicator + prominent centre Upload button */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t-2 border-border-stone bg-surface-1 px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {/* Home */}
        <Link
          href="/"
          aria-current={normalizedPath === "/" ? "page" : undefined}
          className="flex min-h-[64px] flex-col items-center justify-center gap-0.5 text-[11px] font-heading font-bold"
        >
          <span
            className={cn(
              "inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors",
              normalizedPath === "/"
                ? "bg-primary-soft text-primary-text"
                : "text-text-muted",
            )}
          >
            <Home className="h-5 w-5" aria-hidden="true" />
          </span>
          <span
            className={
              normalizedPath === "/" ? "text-primary-text" : "text-text-muted"
            }
          >
            Home
          </span>
        </Link>

        {/* Tasks */}
        <Link
          href="/tasks"
          aria-current={normalizedPath === "/tasks" ? "page" : undefined}
          className="flex min-h-[64px] flex-col items-center justify-center gap-0.5 text-[11px] font-heading font-bold"
        >
          <span
            className={cn(
              "inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors",
              normalizedPath === "/tasks"
                ? "bg-blue-soft text-blue-ink"
                : "text-text-muted",
            )}
          >
            <CheckSquare className="h-5 w-5" aria-hidden="true" />
          </span>
          <span
            className={
              normalizedPath === "/tasks" ? "text-blue-ink" : "text-text-muted"
            }
          >
            Tasks
          </span>
        </Link>

        {/* Centre prominent Upload button */}
        <div className="flex items-center justify-center">
          <Link
            href="/upload"
            aria-label="Upload work or certificate"
            aria-current={normalizedPath === "/upload" ? "page" : undefined}
            className="inline-flex h-12 w-12 -translate-y-2 items-center justify-center rounded-[16px] border-2 border-primary border-b-[4px] border-b-[var(--primary-bottom)] bg-primary text-white transition active:translate-y-0 active:border-b-2"
          >
            <Plus className="h-6 w-6" strokeWidth={2.75} aria-hidden="true" />
          </Link>
        </div>

        {/* Profile */}
        <Link
          href="/profile"
          aria-current={normalizedPath === "/profile" ? "page" : undefined}
          className="flex min-h-[64px] flex-col items-center justify-center gap-0.5 text-[11px] font-heading font-bold"
        >
          <span
            className={cn(
              "inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors",
              normalizedPath === "/profile"
                ? "bg-violet-soft text-violet-ink"
                : "text-text-muted",
            )}
          >
            <User className="h-5 w-5" aria-hidden="true" />
          </span>
          <span
            className={
              normalizedPath === "/profile"
                ? "text-violet-ink"
                : "text-text-muted"
            }
          >
            Profile
          </span>
        </Link>

        {/* More sheet */}
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="More navigation links"
              className="flex min-h-[64px] flex-col items-center justify-center gap-0.5 text-[11px] font-heading font-bold"
            >
              <span
                className={cn(
                  "inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors",
                  moreActive
                    ? "bg-gold-soft text-gold-text"
                    : "text-text-muted",
                )}
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </span>
              <span
                className={moreActive ? "text-gold-text" : "text-text-muted"}
              >
                More
              </span>
            </button>
          </SheetTrigger>
          <SheetContent side="bottom">
            <div className="mb-4 flex items-center gap-3 border-b-2 border-border-stone pb-4">
              <Avatar
                name={displayName}
                domain={viewer?.domain}
                role={viewer?.role}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <SheetTitle className="truncate font-heading text-base font-bold">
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
                  <p className="px-2 font-heading text-[11px] font-bold uppercase tracking-widest text-text-muted">
                    {group.label}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isLinkActive(normalizedPath, item);
                      return (
                        <SheetClose asChild key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex min-h-11 items-center gap-3 rounded-[14px] border-2 px-3 font-heading text-sm font-semibold transition-colors",
                              active
                                ? "border-primary-border bg-primary-soft text-primary-text"
                                : "border-transparent text-text-primary hover:bg-surface-2",
                            )}
                          >
                            <span
                              className={cn(
                                "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]",
                                active ? "bg-primary text-white" : item.chipClass,
                              )}
                              aria-hidden="true"
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <span>{item.label}</span>
                          </Link>
                        </SheetClose>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="space-y-2 border-t-2 border-border-stone pt-3">
                <SheetClose asChild>
                  <Link
                    href="/settings"
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-[14px] border-2 px-3 font-heading text-sm font-semibold",
                      normalizedPath === "/settings"
                        ? "border-primary-border bg-primary-soft text-primary-text"
                        : "border-transparent text-text-primary hover:bg-surface-2",
                    )}
                  >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-surface-2 text-text-secondary">
                      <Settings className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span>Settings</span>
                  </Link>
                </SheetClose>
                <ThemeToggle />
              </div>

              {configured && (
                <div className="border-t-2 border-border-stone pt-3">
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
