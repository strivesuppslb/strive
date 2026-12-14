"use client";

import { createClient } from "@/lib/supabase/browser";
import { registerCustomer } from "@repo/platform/actions/auth";
import { emailLink } from "@repo/platform/email-link";
import { PhoneField } from "@repo/platform/phone-field";
import { sendVerificationEmail } from "@repo/platform/send-verification";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function DashboardLogin({
  configured,
  notice,
}: {
  configured: boolean;
  notice?: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <div className="cms-login">
      <form
        className="cms-card cms-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!configured) {
            setError("Add the Supabase URL and publishable key in apps/strive/.env.local.");
            return;
          }
          const form = new FormData(event.currentTarget);
          const email = String(form.get("email") ?? "");
          const password = String(form.get("password") ?? "");
          const fullName = String(form.get("fullName") ?? "").trim();
          const countryIso = String(form.get("countryIso") ?? "");
          const nationalNumber = String(form.get("nationalNumber") ?? "");
          setPending(true);
          setError(null);
          setMessage(null);
          const supabase = createClient();
          if (mode === "forgot") {
            const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
              redirectTo: emailLink("/account/reset"),
            });
            setPending(false);
            if (resetError) {
              setError(resetError.message);
              return;
            }
            setMessage("Check your email for a link to choose a new password.");
            return;
          }
          if (mode === "signup") {
            const result = await registerCustomer({ fullName, email, password, countryIso, nationalNumber });
            if (result.error) {
              setPending(false);
              setError(result.error);
              return;
            }
            await sendVerificationEmail(email);
            setPending(false);
          } else {
            const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
            setPending(false);
            if (signInError) {
              setError(signInError.message);
              return;
            }
          }
          router.refresh();
        }}
      >
        <p className="cms-muted">Admin</p>
        <h1>{mode === "signup" ? "Create account" : mode === "forgot" ? "Reset password" : "Staff sign in"}</h1>
        {mode === "signup" ? (
          <>
            <label className="cms-field">
              <span>Name</span>
              <input name="fullName" required minLength={2} />
            </label>
            <PhoneField />
          </>
        ) : null}
        <label className="cms-field">
          <span>Email</span>
          <input name="email" type="email" required />
        </label>
        {mode === "forgot" ? null : (
          <label className="cms-field">
            <span>Password</span>
            <input name="password" type="password" required minLength={8} />
          </label>
        )}
        {error ? <p className="cms-error">{error}</p> : null}
        {message ? <p className="cms-muted">{message}</p> : null}
        {notice ? <p className="cms-muted">{notice}</p> : null}
        <button className="cms-btn" disabled={pending} type="submit">
          {pending ? "Please wait" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
        </button>
        <button
          className="cms-btn-ghost"
          type="button"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
        >
          {mode === "signin" ? "Need an account?" : "Already have an account?"}
        </button>
        {mode === "forgot" ? null : (
          <button className="cms-btn-ghost" type="button" onClick={() => setMode("forgot")}>
            Forgot password
          </button>
        )}
        <p className="cms-muted">
          A new account is a customer until you promote it to admin for this store. The SQL is in the README.
        </p>
      </form>
    </div>
  );
}
