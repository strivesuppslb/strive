"use client";

import type { ReactNode } from "react";

let publicConfig: { url: string; key: string; brandSlug: string } | null = null;

export function SupabaseBrowserConfig({
  url,
  publishableKey,
  brandSlug,
  children,
}: {
  url: string;
  publishableKey: string;
  brandSlug: string;
  children: ReactNode;
}) {
  if (url && publishableKey) {
    publicConfig = { url, key: publishableKey, brandSlug: brandSlug || "strive" };
  } else if (brandSlug) {
    publicConfig = { url: "", key: "", brandSlug };
  }

  return children;
}

export function browserSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";

  if (url && key) {
    return {
      url,
      key,
      brandSlug: publicConfig?.brandSlug || process.env.NEXT_PUBLIC_BRAND_SLUG || "strive",
    };
  }

  if (publicConfig?.url && publicConfig.key) return publicConfig;
  return null;
}

export function browserBrandSlug() {
  return publicConfig?.brandSlug || process.env.NEXT_PUBLIC_BRAND_SLUG || "strive";
}
