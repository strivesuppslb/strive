import { emailLink } from "./email-link";
import { createClient } from "./supabase/browser";

export async function sendVerificationEmail(email: string) {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: emailLink("/account/verified"),
    },
  });
  return { error: error?.message ?? null };
}
