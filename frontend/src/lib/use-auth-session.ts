"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatAuthError } from "@/lib/auth-errors";
import {
  canManageDomain as checkCanManageDomain,
  canRemoveMembers,
  isCore as checkIsCore,
  isManager as checkIsManager,
  isPresident as checkIsPresident,
  normalizeRole,
  normalizeStatus,
  type ClubRole,
  type MemberStatus,
  type ViewerState,
} from "@/lib/roles";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

/**
 * Loads the current authenticated viewer's session, name, member code,
 * role, domain, and approval status. Redirects to `/login` when signed out.
 */
export function useViewer(): ViewerState {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [userId, setUserId] = useState<string | null>(null);
  const [fullName, setFullName] = useState<string | null>(null);
  const [memberCode, setMemberCode] = useState<string | null>(null);
  const [role, setRole] = useState<ClubRole | null>(null);
  const [domain, setDomain] = useState<string | null>(null);
  const [status, setStatus] = useState<MemberStatus | null>(null);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!configured) return;

    let active = true;
    const supabase = getSupabaseClient();

    async function loadViewerProfile(uid: string) {
      const delays = [0, 350, 750];
      for (const delay of delays) {
        if (delay > 0) {
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
        const { data, error: profileError } = await supabase
          .from("profiles")
          .select("full_name, member_code, role, domain, status")
          .eq("id", uid)
          .maybeSingle();

        if (profileError) throw profileError;
        if (data) {
          return {
            fullName: (data.full_name as string | null) ?? null,
            memberCode: (data.member_code as string | null) ?? null,
            role: normalizeRole(data.role),
            domain: (data.domain as string | null) ?? null,
            status: normalizeStatus(data.status),
          };
        }
      }
      return null;
    }

    async function hydrate() {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (!active) return;

        if (sessionError) {
          setError(formatAuthError(sessionError));
          setLoading(false);
          return;
        }

        if (!data.session) {
          router.replace("/login");
          return;
        }

        const uid = data.session.user.id;
        setUserId(uid);

        const loaded = await loadViewerProfile(uid);
        if (!active) return;

        if (!loaded) {
          setError(
            "Your profile could not be loaded yet. Please refresh in a moment.",
          );
          setLoading(false);
          return;
        }

        setFullName(loaded.fullName);
        setMemberCode(loaded.memberCode);
        setRole(loaded.role);
        setDomain(loaded.domain);
        setStatus(loaded.status);
        setError(null);
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setError(formatAuthError(err));
        setLoading(false);
      }
    }

    hydrate();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session) {
        setUserId(null);
        setFullName(null);
        setMemberCode(null);
        setRole(null);
        setDomain(null);
        setStatus(null);
        router.replace("/login");
      } else {
        setUserId(session.user.id);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [configured, router, reloadToken]);

  const isCore = checkIsCore(role);
  const isPresident = checkIsPresident(role);
  const isManager = checkIsManager(role);
  const canRemove = canRemoveMembers(role);

  const canManageDomain = useCallback(
    (targetDomain: string | null | undefined) =>
      checkCanManageDomain(role, domain, targetDomain),
    [role, domain],
  );

  return {
    configured,
    userId,
    fullName,
    memberCode,
    role,
    domain,
    status,
    isCore,
    isPresident,
    isManager,
    canRemove,
    canManageDomain,
    loading,
    error,
    refresh,
  };
}

/** Backwards-friendly alias so existing imports stay concise. */
export const useAuthSession = useViewer;
