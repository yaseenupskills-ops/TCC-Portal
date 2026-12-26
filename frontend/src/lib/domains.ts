export const DOMAIN_OPTIONS = [
  { value: "web", label: "Web" },
  { value: "ai", label: "AI" },
  { value: "cyber", label: "Cyber" },
  { value: "other", label: "Other" },
] as const;

export type DomainValue = (typeof DOMAIN_OPTIONS)[number]["value"];

const DOMAIN_LABELS: Record<string, string> = Object.fromEntries(
  DOMAIN_OPTIONS.map((option) => [option.value, option.label]),
);

export function formatDomainLabel(domain: string | null | undefined): string {
  if (!domain) return "Not set";
  const normalized = domain.trim().toLowerCase();
  return DOMAIN_LABELS[normalized] ?? domain;
}
