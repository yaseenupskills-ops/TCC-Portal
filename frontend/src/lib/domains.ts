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
