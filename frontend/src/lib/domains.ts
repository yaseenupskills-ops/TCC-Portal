export const DOMAINS = [
  "Design Team",
  "R&D Team",
  "OLPR Team",
  "Marketing Team",
  "Media Team",
  "Content Team",
  "Technical Team",
] as const;

export type DomainName = (typeof DOMAINS)[number];

/**
 * Muted earthy accent hues per team (zero neon).
 * Used ONLY in badges, avatars, and thin card top strips.
 */
export const DOMAIN_ACCENTS: Record<DomainName, string> = {
  "Design Team": "#b86f60",
  "R&D Team": "#6b82a8",
  "OLPR Team": "#b58b4e",
  "Marketing Team": "#9b6b84",
  "Media Team": "#78946e",
  "Content Team": "#b89762",
  "Technical Team": "#2a9d8f",
};

export const CORE_TEAM_ACCENT = "#c9a24b";

/**
 * Convenience list kept compatible with existing `<select>` rendering.
 * Each option stores and displays the exact canonical team string.
 */
export const DOMAIN_OPTIONS = DOMAINS.map((name) => ({
  value: name,
  label: name,
}));

export type DomainValue = DomainName;

export function isValidDomain(
  value: string | null | undefined,
): value is DomainName {
  if (!value) return false;
  return (DOMAINS as readonly string[]).includes(value);
}

export function formatDomainLabel(
  domain: string | null | undefined,
  emptyLabel = "Club-wide",
): string {
  if (!domain || !domain.trim()) return emptyLabel;
  return domain;
}

export function getDomainAccent(
  domain: string | null | undefined,
  isCoreRole = false,
): string {
  if (isCoreRole) return CORE_TEAM_ACCENT;
  if (isValidDomain(domain)) return DOMAIN_ACCENTS[domain];
  return "#8a7f70";
}
