import { BrandLogo } from "@/components/BrandLogo";

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading TCC Portal"
      className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 bg-bg-app px-4"
    >
      <BrandLogo size={88} className="animate-pulse" />
      <div className="text-center">
        <p className="font-heading text-base font-extrabold tracking-tight text-text-primary">
          TCC Portal
        </p>
        <p lang="ta" className="font-tamil text-xs font-semibold text-primary-text">
          தமிழ் கணினி மன்றம்
        </p>
      </div>
    </div>
  );
}
