"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResetPasswordForm({
  updatePassword,
}: {
  updatePassword: (password: string) => Promise<{ error: string | null }>;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <section className="auth-panel">
      <p className="eyebrow">Account</p>
      <h2>Choose a new password</h2>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (password !== confirm) {
            setError("The two passwords do not match.");
            return;
          }
          setPending(true);
          setError(null);
          const result = await updatePassword(password);
          setPending(false);
          if (result.error) {
            setError(result.error);
            return;
          }
          router.push("/account");
          router.refresh();
        }}
      >
        <label>
          New password
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label>
          Confirm password
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        </label>
        {error ? <p className="form-error">{error}</p> : null}
        <button className="lime-button" type="submit" disabled={pending}>
          {pending ? "Saving" : "Update password"}
        </button>
      </form>
    </section>
  );
}
