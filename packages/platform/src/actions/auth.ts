"use server";

import { headers } from "next/headers";
import {
  canonicalSiteUrl,
  sendBrandedPasswordResetEmail,
  sendBrandedVerificationEmail,
} from "../auth-email";
import { formatPhone } from "../calling-codes";
import { hasServiceRole, isSupabaseConfigured } from "../config";
import { getBrand, getSessionProfile } from "../data";
import { createAdminClient } from "../supabase/admin";
import { createClient } from "../supabase/server";

export async function registerCustomer(input: {
  fullName: string;
  email: string;
  password: string;
  countryIso: string;
  nationalNumber: string;
}) {
  if (!hasServiceRole()) return { error: "Add the Supabase secret key before creating accounts." };

  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  const phone = formatPhone(input.countryIso, input.nationalNumber);
  if (fullName.length < 2 || fullName.length > 80) return { error: "Enter your name." };
  if (!email.includes("@")) return { error: "Enter a valid email." };
  if (input.password.length < 8) return { error: "Use at least 8 characters." };
  if (!phone) return { error: "Choose a country code and enter the phone number." };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone },
  });
  if (error) return { error: error.message };

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password: input.password,
  });
  if (signInError) return { error: signInError.message };

  return { error: null };
}

export async function sendVerificationEmailAction(email?: string) {
  if (!isSupabaseConfigured()) {
    return { error: "Connect Supabase first." };
  }

  const [profile, brand, headerStore] = await Promise.all([
    getSessionProfile(),
    getBrand(),
    headers(),
  ]);

  if (!profile) {
    return { error: "Sign in first." };
  }

  const targetEmail = profile.email.trim().toLowerCase();
  if (email && email.trim().toLowerCase() !== targetEmail) {
    return { error: "Not allowed." };
  }

  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const baseUrl = canonicalSiteUrl(host);

  if (hasServiceRole() && process.env.RESEND_API_KEY?.trim()) {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: targetEmail,
    });

    const tokenHash = data?.properties?.hashed_token;
    const verificationType = data?.properties?.verification_type || "magiclink";
    if (error || !tokenHash) {
      return { error: error?.message ?? "Could not create verification link." };
    }

    const verifyUrl = `${baseUrl}/auth/callback?next=${encodeURIComponent("/account/verified")}&token_hash=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(verificationType)}`;
    const mail = await sendBrandedVerificationEmail({
      brand,
      to: targetEmail,
      fullName: profile.fullName,
      verifyUrl,
    });

    if (!mail.sent) {
      return { error: mail.error ?? "Could not send verification email." };
    }
    return { error: null };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: targetEmail,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${baseUrl}/auth/callback?next=${encodeURIComponent("/account/verified")}`,
    },
  });
  return { error: error?.message ?? null };
}

export async function requestPasswordReset(email: string) {
  if (!isSupabaseConfigured()) {
    return { error: "Connect Supabase first." };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { error: "Enter a valid email address." };
  }

  const [brand, headerStore] = await Promise.all([getBrand(), headers()]);
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const baseUrl = canonicalSiteUrl(host);

  if (hasServiceRole() && process.env.RESEND_API_KEY?.trim()) {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.generateLink({
      type: "recovery",
      email: cleanEmail,
    });

    // Never leak whether an account exists for a given email.
    if (error || !data?.properties?.hashed_token) {
      return { error: null };
    }

    const fullName =
      typeof data.user?.user_metadata?.full_name === "string"
        ? data.user.user_metadata.full_name
        : null;

    const verificationType = data.properties.verification_type || "recovery";
    const resetUrl = `${baseUrl}/auth/callback?next=${encodeURIComponent("/account/reset")}&token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=${encodeURIComponent(verificationType)}`;
    const mail = await sendBrandedPasswordResetEmail({
      brand,
      to: cleanEmail,
      fullName,
      resetUrl,
    });

    if (!mail.sent) {
      return { error: "Could not send password reset email." };
    }
    return { error: null };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: `${baseUrl}/auth/callback?next=${encodeURIComponent("/account/reset")}`,
  });
  return { error: error?.message ?? null };
}
