import { browserSupabaseConfig } from "../browser-config";
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const config = browserSupabaseConfig();
  if (!config) {
    throw new Error("Supabase is not configured");
  }

  return createBrowserClient(config.url, config.key);
}
