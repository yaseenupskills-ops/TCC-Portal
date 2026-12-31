export const DOMAINS = [
  "Design Team",
  "R&D Team",
  "O&PR Team",
  "Marketing Team",
  "Media Team",
  "Content Team",
  "Technical Team",
] as const;

export type DomainName = (typeof DOMAINS)[number];

/** URL- and key-safe slugs so "&" never enters routes, queries, or React keys. */
export const DOMAIN_SLUGS: Record<DomainName, string> = {
  "Design Team": "design",
  "R&D Team": "r-and-d",
  "O&PR Team": "o-and-pr",
  "Marketing Team": "marketing",
  "Media Team": "media",
  "Content Team": "content",
  "Technical Team": "technical",
};

const SLUG_TO_DOMAIN: Record<string, DomainName> = Object.fromEntries(
  (Object.entries(DOMAIN_SLUGS) as [DomainName, string][]).map(
    ([name, slug]) => [slug, name],
  ),
);

export const DOMAIN_ACCENTS: Record<DomainName, string> = {
  "Design Team": "var(--domain-design)",
  "R&D Team": "var(--domain-rnd)",
  "O&PR Team": "var(--domain-oandpr)",
  "Marketing Team": "var(--domain-marketing)",
  "Media Team": "var(--domain-media)",
  "Content Team": "var(--domain-content)",
  "Technical Team": "var(--domain-technical)",
};

export const DOMAIN_SOFT_ACCENTS: Record<DomainName, string> = {
  "Design Team": "var(--domain-design-soft)",
  "R&D Team": "var(--domain-rnd-soft)",
  "O&PR Team": "var(--domain-oandpr-soft)",
  "Marketing Team": "var(--domain-marketing-soft)",
  "Media Team": "var(--domain-media-soft)",
  "Content Team": "var(--domain-content-soft)",
  "Technical Team": "var(--domain-technical-soft)",
};

export const DOMAIN_INK_ACCENTS: Record<DomainName, string> = {
  "Design Team": "var(--domain-design-ink)",
  "R&D Team": "var(--domain-rnd-ink)",
  "O&PR Team": "var(--domain-oandpr-ink)",
  "Marketing Team": "var(--domain-marketing-ink)",
  "Media Team": "var(--domain-media-ink)",
  "Content Team": "var(--domain-content-ink)",
  "Technical Team": "var(--domain-technical-ink)",
};

export const CORE_TEAM_ACCENT = "var(--gold)";
export const CORE_TEAM_SOFT_ACCENT = "var(--gold-soft)";
export const CORE_TEAM_INK_ACCENT = "var(--gold-text)";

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

/** Returns a URL- and key-safe slug (e.g. "o-and-pr") for any domain name. */
export function getDomainSlug(domain: string | null | undefined): string {
  if (!domain) return "club-wide";
  if (isValidDomain(domain)) return DOMAIN_SLUGS[domain];
  return domain
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Maps a domain slug (e.g. "o-and-pr") back to the exact stored domain name. */
export function getDomainFromSlug(
  slug: string | null | undefined,
): DomainName | null {
  if (!slug) return null;
  return SLUG_TO_DOMAIN[slug.trim().toLowerCase()] ?? null;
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

export function getDomainInkAccent(
  domain: string | null | undefined,
  isCoreRole = false,
): string {
  if (isCoreRole) return CORE_TEAM_INK_ACCENT;
  if (isValidDomain(domain)) return DOMAIN_INK_ACCENTS[domain];
  return "var(--text-secondary)";
}

/** Ensures white/dark ink on solid domain avatar fills passes WCAG AA. */
export function getDomainOnSolidInk(
  domain: string | null | undefined,
  isCoreRole = false,
): string {
  if (isCoreRole) return "#1B1530";
  switch (domain) {
    case "R&D Team":
    case "Technical Team":
      return "#FFFFFF";
    default:
      return "#1B1530";
  }
}
