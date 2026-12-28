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
 * Semantic CSS variable references so domain accents switch automatically
 * between Light and Dark themes without JS re-renders.
 */
export const DOMAIN_ACCENTS: Record<DomainName, string> = {
  "Design Team": "var(--domain-design)",
  "R&D Team": "var(--domain-rnd)",
  "OLPR Team": "var(--domain-olpr)",
  "Marketing Team": "var(--domain-marketing)",
  "Media Team": "var(--domain-media)",
  "Content Team": "var(--domain-content)",
  "Technical Team": "var(--domain-technical)",
};

export const DOMAIN_SOFT_ACCENTS: Record<DomainName, string> = {
  "Design Team": "var(--domain-design-soft)",
  "R&D Team": "var(--domain-rnd-soft)",
  "OLPR Team": "var(--domain-olpr-soft)",
  "Marketing Team": "var(--domain-marketing-soft)",
  "Media Team": "var(--domain-media-soft)",
  "Content Team": "var(--domain-content-soft)",
  "Technical Team": "var(--domain-technical-soft)",
};

export const CORE_TEAM_ACCENT = "var(--gold)";
export const CORE_TEAM_SOFT_ACCENT = "var(--gold-soft)";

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
  return "var(--text-muted)";
}

export function getDomainSoftAccent(
  domain: string | null | undefined,
  isCoreRole = false,
): string {
  if (isCoreRole) return CORE_TEAM_SOFT_ACCENT;
  if (isValidDomain(domain)) return DOMAIN_SOFT_ACCENTS[domain];
  return "var(--surface-2)";
}
