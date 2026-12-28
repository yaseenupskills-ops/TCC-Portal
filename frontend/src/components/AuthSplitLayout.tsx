import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandHeader";
import { CommunityHeroIllustration } from "@/components/ui/illustrations";
import { cn } from "@/lib/utils";

interface AuthSplitLayoutProps {
  children: ReactNode;
  footer?: ReactNode;
  panelColor?: "vermilion" | "violet" | "gold";
  illustration?: ReactNode;
  className?: string;
}

const panelStyles = {
  vermilion: "bg-vermilion-deep text-white",
  violet: "bg-violet-solid text-white",
  gold: "bg-gold text-[#1B1530]",
} as const;

export function AuthSplitLayout({
  children,
  footer,
  panelColor = "vermilion",
  illustration,
  className,
}: AuthSplitLayoutProps) {
  const isLightPanel = panelColor === "gold";

  return (
    <div
      className={cn(
        "grid min-h-dvh flex-1 bg-bg-app lg:grid-cols-[minmax(380px,0.95fr)_1.05fr]",
        className,
      )}
    >
      {/* Left bold colour panel */}
      <aside
        className={cn(
          "relative hidden flex-col justify-between overflow-hidden border-r-2 border-border-stone p-10 xl:p-14 lg:flex",
          panelStyles[panelColor],
        )}
      >
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-[14px] border-2 font-heading text-sm font-extrabold",
              isLightPanel
                ? "border-[#1B1530]/20 bg-[#1B1530] text-gold"
                : "border-white/30 bg-white/15 text-white",
            )}
            aria-hidden="true"
          >
            TC
          </div>
          <div>
            <p className="font-heading text-sm font-extrabold tracking-tight">
              TCC Portal
            </p>
            <p lang="ta" className="font-tamil text-xs opacity-90">
              தமிழ் கணினி மன்றம்
            </p>
          </div>
        </div>

        <div className="my-auto flex flex-col items-start gap-6 py-8">
          <div className="w-full max-w-[300px]">
            {illustration ?? <CommunityHeroIllustration />}
          </div>
          <div className="max-w-md space-y-2.5">
            <p lang="ta" className="font-tamil text-2xl font-bold leading-snug">
              தமிழ் கணினி மன்றம்
            </p>
            <h2 className="font-heading text-3xl font-extrabold tracking-tight xl:text-[36px] xl:leading-tight">
              Build, earn stars, and grow with your team.
            </h2>
            <p className="text-sm leading-relaxed opacity-90">
              Upload projects and certificates, track attendance with QR codes,
              and stay on top of weekly club tasks.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-current/20 pt-5 text-xs font-semibold opacity-85">
          <span>7 Teams · Core Leadership</span>
          <span className="font-mono">TCC</span>
        </div>
      </aside>

      {/* Right form / status panel */}
      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-page-in space-y-6">
          <div className="flex items-center justify-center gap-3 lg:hidden">
            <BrandMark size="sm" />
            <div>
              <p className="font-heading text-base font-extrabold tracking-tight text-text-primary">
                TCC Portal
              </p>
              <p lang="ta" className="font-tamil text-xs font-semibold text-primary-text">
                தமிழ் கணினி மன்றம்
              </p>
            </div>
          </div>

          {children}

          {footer && (
            <div className="text-center text-sm font-medium text-text-secondary">
              {footer}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
