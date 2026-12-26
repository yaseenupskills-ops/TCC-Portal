"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatAuthError } from "@/lib/auth-errors";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

interface UseAuthSessionResult {
  configured: boolean;
  userId: string | null;
  loading: boolean;
  error: string | null;
}

export function useAuthSession(): UseAuthSessionResult {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;

    let active = true;
    const supabase = getSupabaseClient();

    supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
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
        setUserId(data.session.user.id);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(formatAuthError(err));
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session) {
        setUserId(null);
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

  return { configured, userId, loading, error };
}
