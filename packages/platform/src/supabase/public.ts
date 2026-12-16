import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, publishableKey } from "../config";

export function createPublicClient() {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured");
  }

  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, publishableKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
