"use client";

import { formatMoney, paymentLabel, statusLabel, type StoreOrder } from "@repo/commerce";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { sendVerificationEmail } from "./send-verification";
import { createClient } from "./supabase/browser";

type ActionResult = { error: string | null };

export function AccountScreen({
  fullName,
  email,
  phone,
  emailVerified,
  justVerified,
  orders,
  currency,
  updateName,
  updatePassword,
}: {
  fullName: string;
  email: string;
  phone: string | null;
  emailVerified: boolean;
  justVerified: boolean;
  orders: StoreOrder[];
  currency: string;
  updateName: (fullName: string) => Promise<ActionResult>;
  updatePassword: (password: string) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [name, setName] = useState(fullName);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [nameMessage, setNameMessage] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [pending, setPending] = useState<"name" | "password" | "out" | "mail" | null>(null);
  const [mailMessage, setMailMessage] = useState<string | null>(null);
  const [mailError, setMailError] = useState<string | null>(null);
  const [signupNote, setSignupNote] = useState<string | null>(null);

  useEffect(() => {
    const notice = sessionStorage.getItem("verify-email-notice");
    if (!notice) return;
    sessionStorage.removeItem("verify-email-notice");
    setSignupNote(
      notice === "sent"
        ? "We sent a verification email. You can place an order before you open it."
        : "Your account is ready. The verification email could not be sent yet.",
    );
  }, []);

  return (
    <section className="account-screen">
      <header className="account-hero">
        <div>
          <p className="account-kicker">Profile</p>
          <h1>{fullName}</h1>
          <p className="account-email">{email}</p>
          {phone ? <p className="account-email">{phone}</p> : null}
          {justVerified || emailVerified ? <p className="account-ok">Email verified.</p> : null}
          {signupNote ? <p className="account-ok">{signupNote}</p> : null}
          {!emailVerified && !justVerified ? (
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                setPending("mail");
                setMailError(null);
                setMailMessage(null);
                const result = await sendVerificationEmail(email);
                setPending(null);
                if (result.error) {
                  setMailError(result.error);
                  return;
                }
                setMailMessage("Verification email sent. You can keep ordering.");
              }}
            >
              <p>Your email is not verified yet. You can still place orders.</p>
              {mailError ? <p className="account-error">{mailError}</p> : null}
              {mailMessage ? <p className="account-ok">{mailMessage}</p> : null}
              <button type="submit" disabled={pending === "mail"}>
                {pending === "mail" ? "Sending" : "Resend verification email"}
              </button>
            </form>
          ) : null}
        </div>
        <button
          className="account-text-button"
          type="button"
          disabled={pending === "out"}
          onClick={async () => {
            setPending("out");
            const supabase = createClient();
            await supabase.auth.signOut();
            router.refresh();
            router.push("/");
          }}
        >
          {pending === "out" ? "Signing out" : "Sign out"}
        </button>
      </header>

      <div className="account-grid">
        <form
          className="account-card"
          onSubmit={async (event) => {
            event.preventDefault();
            setPending("name");
            setNameError(null);
            setNameMessage(null);
            const result = await updateName(name);
            setPending(null);
            if (result.error) {
              setNameError(result.error);
              return;
            }
            setNameMessage("Name saved.");
            router.refresh();
          }}
        >
          <div className="account-card-copy">
            <h2>Name</h2>
            <p>The name printed on your orders.</p>
          </div>
          <label>
            Full name
            <input
              value={name}
              minLength={2}
              maxLength={80}
              required
              autoComplete="name"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          {nameError ? <p className="account-error">{nameError}</p> : null}
          {nameMessage ? <p className="account-ok">{nameMessage}</p> : null}
          <button type="submit" disabled={pending === "name"}>
            {pending === "name" ? "Saving" : "Save name"}
          </button>
        </form>

        <form
          className="account-card"
          onSubmit={async (event) => {
            event.preventDefault();
            setPasswordError(null);
            setPasswordMessage(null);
            if (password !== confirm) {
              setPasswordError("The two passwords do not match.");
              return;
            }
            setPending("password");
            const result = await updatePassword(password);
            setPending(null);
            if (result.error) {
              setPasswordError(result.error);
              return;
            }
            setPassword("");
            setConfirm("");
            setPasswordMessage("Password updated.");
          }}
        >
          <div className="account-card-copy">
            <h2>Password</h2>
            <p>At least 8 characters. Enter it twice.</p>
          </div>
          <div className="account-fields">
            <label>
              New password
              <input
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <label>
              Confirm password
              <input
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </label>
          </div>
          {passwordError ? <p className="account-error">{passwordError}</p> : null}
          {passwordMessage ? <p className="account-ok">{passwordMessage}</p> : null}
          <button type="submit" disabled={pending === "password"}>
            {pending === "password" ? "Saving" : "Update password"}
          </button>
        </form>
      </div>

      <div className="account-orders-head">
        <h2>Orders</h2>
        <p>{orders.length === 0 ? "Nothing here yet" : `${orders.length} placed`}</p>
      </div>
      <div className="account-orders">
        {orders.length === 0 ? <p className="account-empty">Shop the line and your orders will show up here.</p> : null}
        {orders.map((order) => (
          <article key={order.id}>
            <div>
              <strong>{order.id.slice(0, 8).toUpperCase()}</strong>
              <p>{order.items.map((item) => `${item.quantity}× ${item.productName}`).join(", ")}</p>
              <p>
                {order.address}, {order.city}
              </p>
            </div>
            <div className="account-order-meta">
              <span>{statusLabel(order.status)}</span>
              <span>{paymentLabel(order.paymentMethod)}</span>
              <strong>{formatMoney(order.totalCents, currency)}</strong>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
