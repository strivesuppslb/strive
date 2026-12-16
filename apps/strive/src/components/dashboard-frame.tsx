"use client";

import { DashboardShell } from "@repo/dashboard";
import { createClient } from "@/lib/supabase/browser";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";

const links = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/products", label: "Products" },
  { href: "/dashboard/catalog", label: "Catalog" },
  { href: "/dashboard/promos", label: "Promo codes" },
  { href: "/dashboard/orders", label: "Orders" },
  { href: "/dashboard/users", label: "Users" },
];

export function DashboardFrame({
  brandName,
  children,
}: {
  brandName: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <DashboardShell
      brandName={brandName}
      nav={links.map((link) => ({
        ...link,
        active: link.href === "/dashboard" ? pathname === link.href : pathname.startsWith(link.href),
      }))}
      onSignOut={async () => {
        const supabase = createClient();
        await supabase.auth.signOut();
        router.refresh();
        router.push("/dashboard");
      }}
    >
      {children}
    </DashboardShell>
  );
}
