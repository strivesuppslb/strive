import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "./supabase/server";

export async function finishAuthCallback(request: Request) {
  const url = new URL(request.url);
  const nextParam = url.searchParams.get("next") ?? "/account";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/account";
  const supabase = await createClient();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const destination = async () => {
    if (next === "/account/verified") {
      await supabase.rpc("mark_email_verified");
      return NextResponse.redirect(new URL("/account?verified=1", url.origin));
    }
    return NextResponse.redirect(new URL(next, url.origin));
  };

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return destination();
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return destination();
  }

  return NextResponse.redirect(new URL("/account?error=link", url.origin));
}
