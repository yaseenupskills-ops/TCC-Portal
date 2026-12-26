interface BrandHeaderProps {
  compact?: boolean;
}

export function BrandHeader({ compact = false }: BrandHeaderProps) {
  return (
    <div
      className={
        compact
          ? "flex items-center gap-3"
          : "flex flex-col items-center text-center gap-3"
      }
    >
      <div
        className={`flex items-center justify-center rounded-xl border border-gold/40 bg-vermilion/20 shadow-[0_0_24px_rgba(168,57,31,0.22)] ${
          compact ? "h-10 w-10 shrink-0" : "h-12 w-12"
        }`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className={compact ? "h-5 w-5 text-gold" : "h-6 w-6 text-gold"}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3L4 8v8l8 5 8-5V8l-8-5Z" />
          <path d="M12 8v8" />
          <path d="M8.5 10.25L12 12.25l3.5-2" />
        </svg>
      </div>
      <div className={compact ? "min-w-0" : ""}>
        <p
          className={`font-semibold tracking-tight text-stone-text ${
            compact ? "text-base leading-tight" : "text-2xl leading-tight"
          }`}
        >
          TCC Portal
        </p>
        <p
          lang="ta"
          className={`font-tamil text-gold/90 ${
            compact ? "text-xs leading-snug" : "mt-0.5 text-sm"
          }`}
        >
          தமிழ் கணினி மன்றம்
        </p>
      </div>
    </div>
  );
}
