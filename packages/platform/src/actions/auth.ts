"use server";

import { hasServiceRole } from "../config";
import { formatPhone } from "../calling-codes";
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
