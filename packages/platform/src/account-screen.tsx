"use client";

import {
  formatMoney,
  formatOrderDateTime,
  paymentLabel,
  statusLabel,
  type StoreOrder,
} from "@repo/commerce";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { sendVerificationEmail } from "./send-verification";
import { createClient } from "./supabase/browser";

type ActionResult = { error: string | null };

function initialsFor(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "S"
  );
}

export function AccountScreen({
  fullName,
  email,
  phone,
  isAdmin = false,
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
  isAdmin?: boolean;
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

  const verified = emailVerified || justVerified;

  useEffect(() => {
    const notice = sessionStorage.getItem("verify-email-notice");
    if (!notice) return;
    sessionStorage.removeItem("verify-email-notice");
    const text =
      notice === "sent"
        ? "We sent a verification email. You can place orders before opening it."
        : "Your account is ready. The verification email could not be sent yet.";
    queueMicrotask(() => setSignupNote(text));
  }, []);

  return (
    <section className="account-screen">
      <header className="account-hero-card">
        <div className="account-profile-main">
          <div className="account-avatar" aria-hidden="true">
            {initialsFor(fullName)}
          </div>
          <div className="account-identity">
            <div className="account-name-row">
              <h1>{fullName}</h1>
              {verified ? (
                <span className="account-badge" data-tone="verified">
                  Verified
                </span>
              ) : (
                <span className="account-badge" data-tone="warn">
                  Unverified
                </span>
              )}
              {isAdmin ? (
                <span className="account-badge" data-tone="admin">
                  Admin
                </span>
              ) : null}
            </div>
            <div className="account-meta-row">
              <span>{email}</span>
              {phone ? (
                <>
                  <i aria-hidden="true">·</i>
                  <span>{phone}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="account-hero-actions">
          {isAdmin ? (
            <a className="account-btn-primary" href="/dashboard">
              Dashboard →
            </a>
          ) : null}
          <button
            className="account-btn-ghost"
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
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {pending === "out" ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </header>

      {signupNote ? <p className="account-notice">{signupNote}</p> : null}

      {!verified ? (
        <div className="account-verify-bar">
          <div className="account-verify-copy">
            <span className="account-verify-dot" aria-hidden="true" />
            <div>
              <strong>Verify your email</strong>
              <p>Your email is not verified yet — you can still place orders anytime.</p>
              {mailError ? <p className="account-error">{mailError}</p> : null}
              {mailMessage ? <p className="account-ok">{mailMessage}</p> : null}
            </div>
          </div>
          <button
            type="button"
            className="account-verify-btn"
            disabled={pending === "mail"}
            onClick={async () => {
              setPending("mail");
              setMailError(null);
              setMailMessage(null);
              const result = await sendVerificationEmail(email);
              setPending(null);
              if (result.error) {
                setMailError(result.error);
                return;
              }
              setMailMessage("Verification email sent.");
            }}
          >
            {pending === "mail" ? "Sending…" : "Resend email"}
          </button>
        </div>
      ) : null}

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
            <h2>Display name</h2>
            <p>Shown on your orders and delivery receipts.</p>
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
          <div className="account-card-foot">
            <button className="account-btn-primary" type="submit" disabled={pending === "name"}>
              {pending === "name" ? "Saving…" : "Save name"}
            </button>
            {nameError ? <p className="account-error">{nameError}</p> : null}
            {nameMessage ? <p className="account-ok">{nameMessage}</p> : null}
          </div>
        </form>

        <form
          className="account-card"
          onSubmit={async (event) => {
            event.preventDefault();
            setPasswordError(null);
            setPasswordMessage(null);
            if (password !== confirm) {
              setPasswordError("Passwords do not match.");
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
            <p>Use at least 8 characters.</p>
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
          <div className="account-card-foot">
            <button className="account-btn-primary" type="submit" disabled={pending === "password"}>
              {pending === "password" ? "Updating…" : "Update password"}
            </button>
            {passwordError ? <p className="account-error">{passwordError}</p> : null}
            {passwordMessage ? <p className="account-ok">{passwordMessage}</p> : null}
          </div>
        </form>
      </div>

      <section className="account-orders-section">
        <div className="account-orders-head">
          <h2>Orders</h2>
          <span className="account-orders-count">
            {orders.length === 0 ? "0 orders" : `${orders.length} ${orders.length === 1 ? "order" : "orders"}`}
          </span>
        </div>

        <div className="account-orders">
          {orders.length === 0 ? (
            <div className="account-empty">
              <p>You haven&apos;t placed any orders yet.</p>
              <a className="account-btn-primary" href="/shop">
                Browse supplements →
              </a>
            </div>
          ) : null}

          {orders.map((order) => (
            <a key={order.id} href={`/orders/${order.id}`} className="account-order-card">
              <div className="account-order-left">
                <div className="account-order-title">
                  <strong>#{order.id.slice(0, 8).toUpperCase()}</strong>
                  <span className="account-status-pill" data-status={order.status}>
                    {statusLabel(order.status)}
                  </span>
                  <time className="account-order-date" dateTime={order.createdAt}>
                    {formatOrderDateTime(order.createdAt)}
                  </time>
                </div>
                <p className="account-order-items">
                  {order.items.map((item) => `${item.quantity}× ${item.productName}`).join(", ")}
                </p>
                <p className="account-order-address">
                  {order.address}, {order.city}
                </p>
              </div>
              <div className="account-order-meta">
                <span className="account-order-pay">{paymentLabel(order.paymentMethod)}</span>
                <strong>{formatMoney(order.totalCents, currency)}</strong>
                <span className="account-order-view">View receipt →</span>
              </div>
            </a>
          ))}
        </div>
      </section>
    </section>
  );
}
