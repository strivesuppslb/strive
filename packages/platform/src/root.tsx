import type { ReactNode } from "react";
import { SupabaseBrowserConfig } from "./browser-config";
import { brandSlug, publishableKey } from "./config";

export function PlatformRoot({ children }: { children: ReactNode }) {
  return (
    <SupabaseBrowserConfig
      url={process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}
      publishableKey={publishableKey()}
      brandSlug={brandSlug}
    >
      {children}
    </SupabaseBrowserConfig>
  );
}
