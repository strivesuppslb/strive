import { getSessionProfile } from "@/lib/data";
import { ResetPasswordForm } from "@repo/platform/reset-password";
import { updateMyPassword } from "@repo/platform/actions/account";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Reset your Strive Lebanon account password.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ResetPasswordPage() {
  const profile = await getSessionProfile();

  if (!profile) {
    return (
      <section className="page">
        <p className="eyebrow">Account</p>
        <h1>This link expired</h1>
        <p className="lede">Request a new password reset from your account page.</p>
        <Link className="lime-button" href="/account">
          Back to account
        </Link>
      </section>
    );
  }

  return (
    <section className="page">
      <ResetPasswordForm updatePassword={updateMyPassword} />
    </section>
  );
}
