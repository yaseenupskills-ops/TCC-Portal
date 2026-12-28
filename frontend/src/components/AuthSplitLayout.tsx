import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandHeader";
import { cn } from "@/lib/utils";

interface AuthSplitLayoutProps {
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function AuthSplitLayout({
  children,
  footer,
  className,
}: AuthSplitLayoutProps) {
  return (
    <div
      className={cn(
        "grid min-h-dvh flex-1 bg-bg-app lg:grid-cols-[minmax(360px,0.95fr)_1.05fr]",
        className,
      )}
    >
      {/* Left etched stone brand panel (desktop) */}
      <aside className="relative hidden flex-col justify-between border-r border-border-stone bg-surface-1 p-10 xl:p-14 lg:flex">
        <div className="flex items-center gap-3">
          <BrandMark size="md" />
          <div>
            <p className="text-sm font-semibold tracking-tight text-text-primary">
              TCC Portal
            </p>
            <p lang="ta" className="font-tamil text-xs text-gold">
              தமிழ் கணினி மன்றம்
            </p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <div className="h-[2px] w-12 bg-gold" aria-hidden="true" />
          <div className="space-y-3">
            <p
              lang="ta"
              className="font-tamil text-2xl font-medium leading-snug text-text-primary xl:text-[28px]"
            >
              தமிழ் கணினி மன்றம்
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-text-primary xl:text-[34px] xl:leading-tight">
              Tamil Computing Club
            </h2>
          </div>
          <p className="font-display text-xl italic leading-relaxed text-text-secondary">
            Crafted for members who build, document, and lead across every team.
          </p>
        </div>

        <div className="flex items-center justify-between border-t border-border-stone pt-5 text-xs text-text-muted">
          <span>Member ID · Uploads · Attendance · Tasks</span>
          <span className="font-mono text-gold/80">TCC</span>
        </div>
      </aside>

      {/* Right form / status panel */}
      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-page-in space-y-6">
          {/* Compact mobile brand header */}
          <div className="flex items-center justify-center gap-3 lg:hidden">
            <BrandMark size="sm" />
            <div>
              <p className="text-base font-semibold tracking-tight text-text-primary">
                TCC Portal
              </p>
              <p lang="ta" className="font-tamil text-xs text-gold">
                தமிழ் கணினி மன்றம்
              </p>
            </div>
          </div>

          {children}

          {footer && <div className="text-center text-sm text-text-secondary">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
