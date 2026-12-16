"use client";

import { registerCustomer, requestPasswordReset } from "./actions/auth";
import { PhoneField } from "./phone-field";
import { sendVerificationEmail } from "./send-verification";
import { createClient } from "./supabase/browser";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Mode = "signup" | "signin" | "forgot";

export function CustomerAuth({
  title,
  configured,
  notice,
  embedded = false,
  forcedMode,
}: {
  title?: string;
  configured: boolean;
  notice?: string | null;
  embedded?: boolean;
  forcedMode?: "signin" | "signup";
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(forcedMode ?? "signin");
  const [error, setError] = useState<string | null>(notice ?? null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <section className={embedded ? "auth-panel auth-panel-embedded" : "auth-panel"}>
      {embedded ? null : (
        <>
          <p className="eyebrow">Account</p>
          {title ? <h2>{title}</h2> : null}
          <div className="auth-switch">
            <button type="button" data-active={mode === "signin"} onClick={() => setMode("signin")}>
              Sign in
            </button>
            <button type="button" data-active={mode === "signup"} onClick={() => setMode("signup")}>
              Create account
            </button>
          </div>
        </>
      )}
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (!configured) {
            setError("Connect Supabase to create accounts.");
            return;
          }
          const form = new FormData(event.currentTarget);
          const email = String(form.get("email") ?? "").trim();
          const password = String(form.get("password") ?? "");
          const fullName = String(form.get("fullName") ?? "").trim();
          const countryIso = String(form.get("countryIso") ?? "");
          const nationalNumber = String(form.get("nationalNumber") ?? "");
          setPending(true);
          setError(null);
          setMessage(null);
          const supabase = createClient();

          if (mode === "forgot") {
            const reset = await requestPasswordReset(email);
            setPending(false);
            if (reset.error) {
              setError(reset.error);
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
            const mail = await sendVerificationEmail(email);
            sessionStorage.setItem("verify-email-notice", mail.error ? "failed" : "sent");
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
        {mode === "signup" ? (
          <label>
            Name
            <input name="fullName" required minLength={2} autoComplete="name" />
          </label>
        ) : null}
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        {mode === "signup" ? <PhoneField /> : null}
        {mode === "forgot" ? null : (
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
          </label>
        )}
        {error ? <p className="form-error">{error}</p> : null}
        {message ? <p className="form-note">{message}</p> : null}
        <div className="auth-footer">
          <button className="lime-button auth-submit-btn" type="submit" disabled={pending}>
            {pending
              ? "Please wait…"
              : mode === "signup"
                ? "Create account"
                : mode === "forgot"
                  ? "Send reset link"
                  : "Sign in"}
          </button>
          {mode === "signin" ? (
            <button className="auth-link" type="button" onClick={() => setMode("forgot")}>
              Forgot password?
            </button>
          ) : mode === "forgot" ? (
            <button className="auth-link" type="button" onClick={() => setMode("signin")}>
              Back to sign in
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
