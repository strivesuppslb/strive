import { CustomerAuth } from "@repo/platform/customer-auth";
import { isSupabaseConfigured } from "@/lib/config";
import { getBrand, getMyOrders, getSessionProfile } from "@/lib/data";
import { AccountScreen } from "@repo/platform/account";
import { updateMyName, updateMyPassword } from "@repo/platform/actions/account";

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

  return (
    <AccountScreen
      fullName={profile.fullName}
      email={profile.email}
      phone={profile.phone}
      emailVerified={Boolean(profile.emailVerifiedAt)}
      justVerified={params.verified === "1"}
      orders={orders}
      currency={brand.currency}
      updateName={updateMyName}
      updatePassword={updateMyPassword}
    />
  );
}
