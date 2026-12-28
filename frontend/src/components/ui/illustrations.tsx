export type IllustrationName =
  | "no-uploads"
  | "no-tasks"
  | "no-sessions"
  | "pending-approval"
  | "empty-leaderboard";

interface IllustrationProps {
  name: IllustrationName;
  className?: string;
}

/**
 * Five original flat geometric SVG illustrations built from simple shapes
 * using the TCC brand palette.
 */
export function Illustration({
  name,
  className = "h-32 w-32",
}: IllustrationProps) {
  switch (name) {
    case "no-uploads":
      return (
        <svg viewBox="0 0 140 120" className={className} aria-hidden="true">
          <circle cx="70" cy="64" r="46" fill="#FFE8E2" />
          <circle cx="28" cy="30" r="8" fill="#FFC53D" />
          <circle cx="114" cy="40" r="6" fill="#2DD4A7" />
          <rect x="38" y="34" width="54" height="62" rx="12" fill="#FFFFFF" stroke="#1B1530" strokeWidth="3" />
          <rect x="48" y="24" width="54" height="62" rx="12" fill="#7C5CFF" stroke="#1B1530" strokeWidth="3" />
          <rect x="58" y="40" width="34" height="6" rx="3" fill="#FFFFFF" />
          <rect x="58" y="54" width="22" height="6" rx="3" fill="#FFC53D" />
          <circle cx="94" cy="82" r="16" fill="#FF5A36" stroke="#1B1530" strokeWidth="3" />
          <path d="M94 89V75M88 81l6-6 6 6" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "no-tasks":
      return (
        <svg viewBox="0 0 140 120" className={className} aria-hidden="true">
          <circle cx="70" cy="62" r="46" fill="#E0FAF2" />
          <circle cx="112" cy="28" r="7" fill="#FF5C8A" />
          <rect x="18" y="76" width="12" height="12" rx="4" transform="rotate(-15 18 76)" fill="#FFC53D" />
          <rect x="40" y="24" width="60" height="74" rx="14" fill="#FFFFFF" stroke="#1B1530" strokeWidth="3" />
          <rect x="54" y="16" width="32" height="16" rx="8" fill="#3B82F6" stroke="#1B1530" strokeWidth="3" />
          <circle cx="56" cy="50" r="6" fill="#2DD4A7" />
          <rect x="68" y="47" width="22" height="6" rx="3" fill="#1B1530" />
          <circle cx="56" cy="68" r="6" fill="#FFC53D" />
          <rect x="68" y="65" width="18" height="6" rx="3" fill="#D5CEE6" />
          <circle cx="56" cy="84" r="6" fill="#FF5A36" />
          <rect x="68" y="81" width="14" height="6" rx="3" fill="#D5CEE6" />
        </svg>
      );

    case "no-sessions":
      return (
        <svg viewBox="0 0 140 120" className={className} aria-hidden="true">
          <circle cx="70" cy="62" r="46" fill="#E6F0FF" />
          <circle cx="26" cy="36" r="7" fill="#FF9F1C" />
          <circle cx="114" cy="84" r="8" fill="#2DD4A7" />
          <rect x="34" y="30" width="72" height="64" rx="14" fill="#FFFFFF" stroke="#1B1530" strokeWidth="3" />
          <rect x="34" y="30" width="72" height="20" rx="10" fill="#FF5A36" stroke="#1B1530" strokeWidth="3" />
          <rect x="48" y="20" width="8" height="18" rx="4" fill="#1B1530" />
          <rect x="84" y="20" width="8" height="18" rx="4" fill="#1B1530" />
          <rect x="48" y="62" width="12" height="10" rx="3" fill="#FFC53D" />
          <rect x="65" y="62" width="12" height="10" rx="3" fill="#7C5CFF" />
          <rect x="82" y="62" width="12" height="10" rx="3" fill="#2DD4A7" />
          <rect x="48" y="77" width="29" height="8" rx="4" fill="#E6F0FF" />
        </svg>
      );

    case "pending-approval":
      return (
        <svg viewBox="0 0 140 120" className={className} aria-hidden="true">
          <circle cx="70" cy="60" r="48" fill="#FFF4CF" />
          <circle cx="26" cy="34" r="7" fill="#7C5CFF" />
          <circle cx="116" cy="38" r="9" fill="#FF5C8A" />
          <circle cx="108" cy="92" r="6" fill="#2DD4A7" />
          <circle cx="70" cy="60" r="34" fill="#FFC53D" stroke="#1B1530" strokeWidth="3" />
          <circle cx="70" cy="60" r="24" fill="#FFFFFF" stroke="#1B1530" strokeWidth="3" />
          <path d="M70 46v16l10 6" fill="none" stroke="#FF5A36" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="70" cy="62" r="4" fill="#1B1530" />
        </svg>
      );

    case "empty-leaderboard":
      return (
        <svg viewBox="0 0 140 120" className={className} aria-hidden="true">
          <circle cx="70" cy="64" r="46" fill="#EFEAFF" />
          <circle cx="30" cy="28" r="7" fill="#FF5C8A" />
          <circle cx="112" cy="32" r="7" fill="#2DD4A7" />
          <rect x="24" y="64" width="28" height="34" rx="8" fill="#3B82F6" stroke="#1B1530" strokeWidth="3" />
          <rect x="56" y="42" width="28" height="56" rx="8" fill="#FFC53D" stroke="#1B1530" strokeWidth="3" />
          <rect x="88" y="72" width="28" height="26" rx="8" fill="#FF9F1C" stroke="#1B1530" strokeWidth="3" />
          <path d="M70 16l4 8 9 1-6.5 6 1.5 9-8-4.5-8 4.5 1.5-9-6.5-6 9-1z" fill="#FF5A36" stroke="#1B1530" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function CommunityHeroIllustration({
  className = "h-56 w-full max-w-xs",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 280 220" className={className} aria-hidden="true">
      <circle cx="140" cy="112" r="88" fill="rgba(255,255,255,0.16)" />
      <rect x="34" y="44" width="90" height="106" rx="18" fill="#FFC53D" stroke="#1B1530" strokeWidth="4" />
      <circle cx="79" cy="84" r="20" fill="#FFFFFF" stroke="#1B1530" strokeWidth="4" />
      <rect x="56" y="116" width="46" height="10" rx="5" fill="#1B1530" />
      <rect x="114" y="28" width="118" height="90" rx="20" fill="#7C5CFF" stroke="#1B1530" strokeWidth="4" />
      <rect x="132" y="48" width="52" height="10" rx="5" fill="#FFFFFF" />
      <rect x="132" y="68" width="82" height="10" rx="5" fill="#2DD4A7" />
      <rect x="132" y="88" width="38" height="10" rx="5" fill="#FFC53D" />
      <rect x="108" y="128" width="132" height="62" rx="18" fill="#FFFFFF" stroke="#1B1530" strokeWidth="4" />
      <circle cx="140" cy="159" r="14" fill="#2DD4A7" stroke="#1B1530" strokeWidth="3" />
      <path d="M134 159l4 4 8-8" fill="none" stroke="#1B1530" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="166" y="149" width="54" height="8" rx="4" fill="#1B1530" />
      <rect x="166" y="163" width="36" height="8" rx="4" fill="#FF5C8A" />
      <circle cx="52" cy="176" r="14" fill="#FF5C8A" stroke="#1B1530" strokeWidth="3" />
      <circle cx="244" cy="54" r="10" fill="#2DD4A7" stroke="#1B1530" strokeWidth="3" />
    </svg>
  );
}
