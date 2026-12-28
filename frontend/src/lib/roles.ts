"use client";

import type { DomainName } from "@/lib/domains";

export type ClubRole =
  | "president"
  | "vice_president"
  | "secretary"
  | "treasurer"
  | "lead"
  | "co_lead"
  | "member";

export type MemberStatus = "pending" | "active" | "removed";

export const CORE_ROLES: readonly ClubRole[] = [
  "president",
  "vice_president",
  "secretary",
  "treasurer",
] as const;

export const ALL_ROLES: readonly ClubRole[] = [
  "president",
  "vice_president",
  "secretary",
  "treasurer",
  "lead",
  "co_lead",
  "member",
] as const;

export const ROLE_LABELS: Record<ClubRole, string> = {
  president: "President",
  vice_president: "Vice President",
  secretary: "Secretary",
  treasurer: "Treasurer",
  lead: "Lead",
  co_lead: "Co-Lead",
  member: "Member",
};

export function normalizeRole(value: unknown): ClubRole {
  if (typeof value === "string" && value in ROLE_LABELS) {
    return value as ClubRole;
  }
  return "member";
}

export function normalizeStatus(value: unknown): MemberStatus {
  if (value === "pending" || value === "active" || value === "removed") {
    return value;
  }
  return "pending";
}

export function formatRoleLabel(
  role: ClubRole | string | null | undefined,
): string {
  if (!role) return ROLE_LABELS.member;
  if (role in ROLE_LABELS) {
    return ROLE_LABELS[role as ClubRole];
  }
  return role;
}

/**
 * Etched in Stone role badge styles:
 * - President: gold filled
 * - Other Core roles: gold outline
 * - Lead: vermilion filled
 * - Co-Lead: vermilion outline
 * - Member: neutral
 */
export function getRoleBadgeClasses(
  role: ClubRole | string | null | undefined,
): string {
  switch (role) {
    case "president":
      return "border border-gold bg-gold text-gold-fg font-semibold";
    case "vice_president":
    case "secretary":
    case "treasurer":
      return "border border-gold-border bg-transparent text-gold-text";
    case "lead":
      return "border border-primary bg-primary text-primary-fg font-semibold";
    case "co_lead":
      return "border border-primary-border bg-transparent text-primary-text";
    default:
      return "border border-border-stone-strong bg-surface-2 text-text-secondary";
  }
}

export function isCore(role: ClubRole | null | undefined): boolean {
  if (!role) return false;
  return (CORE_ROLES as readonly string[]).includes(role);
}

export function isPresident(role: ClubRole | null | undefined): boolean {
  return role === "president";
}

export function isManager(role: ClubRole | null | undefined): boolean {
  return isCore(role) || role === "lead" || role === "co_lead";
}

export function canRemoveMembers(role: ClubRole | null | undefined): boolean {
  return isCore(role) || role === "lead";
}

export function canManageDomain(
  viewerRole: ClubRole | null | undefined,
  viewerDomain: string | null | undefined,
  targetDomain: string | null | undefined,
): boolean {
  if (isCore(viewerRole)) return true;
  if (viewerRole === "lead" || viewerRole === "co_lead") {
    if (!viewerDomain || !targetDomain) return false;
    return viewerDomain === targetDomain;
  }
  return false;
}

/**
 * Roles a Core viewer is allowed to assign via `assign_role`:
 * - President can assign Vice President, Secretary, Treasurer, Lead, Co-Lead, Member.
 * - Other Core members can assign Lead, Co-Lead, Member.
 */
export function getAssignableRoles(
  viewerRole: ClubRole | null | undefined,
): ClubRole[] {
  if (!isCore(viewerRole)) return [];
  if (isPresident(viewerRole)) {
    return [
      "vice_president",
      "secretary",
      "treasurer",
      "lead",
      "co_lead",
      "member",
    ];
  }
  return ["lead", "co_lead", "member"];
}

export interface ViewerState {
  configured: boolean;
  userId: string | null;
  fullName: string | null;
  memberCode: string | null;
  role: ClubRole | null;
  domain: DomainName | string | null;
  status: MemberStatus | null;
  isCore: boolean;
  isPresident: boolean;
  isManager: boolean;
  canRemove: boolean;
  canManageDomain: (targetDomain: string | null | undefined) => boolean;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}
