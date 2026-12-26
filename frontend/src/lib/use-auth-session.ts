"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatAuthError } from "@/lib/auth-errors";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  type MemberRole,
} from "@/lib/supabase";

interface UseAuthSessionResult {
  configured: boolean;
  userId: string | null;
  role: MemberRole | null;
  isLead: boolean;
  loading: boolean;
  error: string | null;
}

export function useAuthSession(): UseAuthSessionResult {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<MemberRole | null>(null);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;

    let active = true;
    const supabase = getSupabaseClient();

    async function loadRole(uid: string): Promise<MemberRole> {
      const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", uid)
        .maybeSingle();

      const value = data?.role;
      if (value === "lead" || value === "admin") {
        return value;
      }
      return "member";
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

        const resolvedRole = await loadRole(uid);
        if (!active) return;
        setRole(resolvedRole);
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
        setRole(null);
        router.replace("/login");
      } else {
        setUserId(session.user.id);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [configured, router]);

  return {
    configured,
    userId,
    role,
    isLead: role === "lead" || role === "admin",
    loading,
    error,
  };
}
