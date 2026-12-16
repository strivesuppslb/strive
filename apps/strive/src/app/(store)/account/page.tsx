import { CustomerAuth } from "@repo/platform/customer-auth";
import { isSupabaseConfigured } from "@/lib/config";
import { getBrand, getMyOrders, getSessionProfile } from "@/lib/data";
import { AccountScreen } from "@repo/platform/account";
import { updateMyName, updateMyPassword } from "@repo/platform/actions/account";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Account & Orders",
  description: "Sign in to manage your Strive Lebanon profile and track your supplement orders.",
  alternates: { canonical: "/account" },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; verified?: string }>;
}) {
  const [profile, brand, params] = await Promise.all([getSessionProfile(), getBrand(), searchParams]);

  if (!profile) {
    return (
      <section className="page">
        <CustomerAuth
          title="Your account"
          configured={isSupabaseConfigured()}
          notice={params.error === "link" ? "That email link expired. Request a new one." : null}
        />
      </section>
    );
  }

  const orders = await getMyOrders();
  const isAdmin = profile.role === "admin" && profile.brandId === brand.id;

  return (
    <AccountScreen
      fullName={profile.fullName}
      email={profile.email}
      phone={profile.phone}
      isAdmin={isAdmin}
      emailVerified={Boolean(profile.emailVerifiedAt)}
      justVerified={params.verified === "1"}
      orders={orders}
      currency={brand.currency}
      updateName={updateMyName}
      updatePassword={updateMyPassword}
    />
  );
}
