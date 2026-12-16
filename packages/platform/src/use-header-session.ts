"use client";

import { useEffect, useState } from "react";
import { browserSupabaseConfig } from "./browser-config";
import { createClient } from "./supabase/browser";

export type HeaderSession = {
  accountName: string | null;
  isAdmin: boolean;
};

const EMPTY_SESSION: HeaderSession = { accountName: null, isAdmin: false };

export function useHeaderSession(brandId: string): HeaderSession {
  const [session, setSession] = useState<HeaderSession>(EMPTY_SESSION);

  useEffect(() => {
    if (!browserSupabaseConfig()) return;

    let active = true;
    const supabase = createClient();

    async function syncUser(userId: string | null | undefined) {
      if (!userId) {
        if (active) setSession(EMPTY_SESSION);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, role, brand_id")
        .eq("id", userId)
        .maybeSingle();

      if (!active) return;
      if (!profile) {
        setSession(EMPTY_SESSION);
        return;
      }

      setSession({
        accountName: profile.full_name,
        isAdmin: profile.role === "admin" && profile.brand_id === brandId,
      });
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      void syncUser(data.session?.user?.id);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void syncUser(nextSession?.user?.id);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [brandId]);

  return session;
}
