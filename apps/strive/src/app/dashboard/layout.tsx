import { DashboardFrame } from "@/components/dashboard-frame";
import { DashboardLogin } from "@/components/dashboard-login";
import { isSupabaseConfigured } from "@/lib/config";
import { getBrand, getSessionProfile } from "@/lib/data";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) {
    return <DashboardLogin configured={false} />;
  }

  const [profile, brand] = await Promise.all([getSessionProfile(), getBrand()]);
  if (!profile) return <DashboardLogin configured />;
  if (profile.role !== "admin" || profile.brandId !== brand.id) {
    return (
      <DashboardLogin
        configured
        notice={`Signed in as ${profile.email}. Promote this account to admin for ${brand.name}, then refresh.`}
      />
    );
  }

  return (
    <DashboardFrame brandName={brand.name}>
      {children}
    </DashboardFrame>
  );
}
