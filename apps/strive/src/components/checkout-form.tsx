"use client";

import {
  cartLineKey,
  formatMoney,
  optionLabel,
  paymentLabel,
  type Brand,
  type Product,
  type Profile,
} from "@repo/commerce";
import { CustomerAuth } from "@repo/platform/customer-auth";
import { useCart } from "@/components/cart-provider";
import { Mark } from "@/components/mark";
import {
  STORE_PHONE_DISPLAY,
  STORE_PHONE_HREF,
  STORE_WHATSAPP_HREF,
} from "@/lib/contact";
import { productAltText } from "@/lib/seo";
import { placeGuestOrder, placeOrder } from "@repo/platform/actions/store";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function CashIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.75" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7 9.5h.01M17 14.5h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function TransferIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 9h14l-3.5-3.5M20 15H6l3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckMark() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 13l4 4L19 7"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GuestIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8.5" r="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 19.5a7 7 0 0 1 14 0"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CheckoutForm({
  profile,
  brand,
  products = [],
  configured,
}: {
  profile: Profile | null;
  brand: Brand;
  products?: Product[];
  configured: boolean;
}) {
  const { items, count, totalCents, clear } = useCart();
  const router = useRouter();
  const [checkoutMode, setCheckoutMode] = useState<"account" | "guest">("account");
  const [method, setMethod] = useState<"cash" | "transfer">("cash");
  const [error, setError] = useState<string | null>(null);
  const [orderStage, setOrderStage] = useState<"idle" | "submitting" | "redirecting">("idle");
  const [signupNote, setSignupNote] = useState<string | null>(null);
  const pending = orderStage !== "idle";

  const productMap = new Map(products.map((product) => [product.id, product]));
  const isGuestMode = !profile && checkoutMode === "guest";

  useEffect(() => {
    const notice = sessionStorage.getItem("verify-email-notice");
    if (!notice) return;
    sessionStorage.removeItem("verify-email-notice");
    const text =
      notice === "sent"
        ? "We sent a verification email. You can place this order before you open it."
        : "Your account is ready. The verification email could not be sent yet.";
    queueMicrotask(() => setSignupNote(text));
  }, []);

  if (items.length === 0 && orderStage === "idle") {
    return (
      <section className="cart-empty-hero">
        <div className="cart-empty-emblem" aria-hidden="true">
          <Mark size={38} />
        </div>
        <p className="eyebrow">Checkout · 0 items</p>
        <h1>Your bag is empty</h1>
        <p className="cart-empty-copy">
          Add supplements to your stack before checking out. You can pay cash on delivery or by Wish transfer.
        </p>
        <div className="cart-empty-actions">
          <Link className="lime-button" href="/shop">
            Shop all formulas →
          </Link>
          <Link className="ghost-button" href="/">
            Back to home
          </Link>
        </div>
      </section>
    );
  }

  const initials = profile
    ? profile.fullName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("") || "S"
    : "";

  const paymentSection = (
    <div className="checkout-section">
      <div className="checkout-section-head">
        <span className="checkout-step-num">02</span>
        <div>
          <h2>Payment method</h2>
          <p>Choose how you want to settle your order.</p>
        </div>
      </div>

      <fieldset className="pay-grid">
        <legend className="sr-only">Payment method</legend>
        {(["cash", "transfer"] as const).map((value) => {
          const active = method === value;
          return (
            <label key={value} className="pay-card" data-active={active}>
              <input
                type="radio"
                name="payment"
                checked={active}
                onChange={() => setMethod(value)}
              />
              <div className="pay-card-top">
                <span className="pay-card-icon">
                  {value === "cash" ? <CashIcon /> : <TransferIcon />}
                </span>
                <span className="pay-card-radio" aria-hidden="true">
                  {active ? <CheckMark /> : null}
                </span>
              </div>
              <strong>{paymentLabel(value)}</strong>
              <span className="pay-card-desc">
                {value === "cash"
                  ? "Pay in cash directly when your order arrives."
                  : `Send Wish transfer to ${STORE_PHONE_DISPLAY} and send your receipt on WhatsApp.`}
              </span>
            </label>
          );
        })}
      </fieldset>

      {method === "cash" ? (
        <p className="note">Have the exact total ready. We collect cash when the order is delivered.</p>
      ) : (
        <div className="note wise-note">
          <p>{brand.transferInstructions}</p>
          <div className="wise-note-links">
            <a href={STORE_WHATSAPP_HREF} target="_blank" rel="noreferrer">
              Send receipt on WhatsApp: {STORE_PHONE_DISPLAY}
            </a>
            <a href={STORE_PHONE_HREF}>Wish / Call: {STORE_PHONE_DISPLAY}</a>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="checkout-wrap">
      <header className="checkout-head">
        <div>
          <p className="eyebrow">Checkout</p>
          <h1>Place the order</h1>
          <p className="checkout-sub">
            Sign in, create an account, or check out directly as a guest — pay cash on delivery or by Wish transfer.
          </p>
        </div>

        <div className="checkout-head-right">
          <ol className="checkout-steps" aria-label="Checkout progress">
            {isGuestMode ? (
              <>
                <li data-state="active">
                  <span>1</span>
                  Guest details
                </li>
                <li data-state="pending">
                  <span>2</span>
                  Confirmation
                </li>
              </>
            ) : (
              <>
                <li data-state={profile ? "done" : "active"}>
                  <span>{profile ? <CheckMark /> : "1"}</span>
                  Account
                </li>
                <li data-state={profile ? "active" : "pending"}>
                  <span>2</span>
                  Delivery &amp; payment
                </li>
              </>
            )}
          </ol>
          <Link href="/cart" className="cart-continue">
            ← Edit bag
          </Link>
        </div>
      </header>

      <section className="checkout-layout">
        <div className="checkout-main">
          {profile ? (
            <>
              <div className="checkout-identity">
                <div className="checkout-avatar" aria-hidden="true">
                  {initials}
                </div>
                <div className="checkout-identity-copy">
                  <strong>{profile.fullName}</strong>
                  <span>{profile.email}</span>
                </div>
                <span className="checkout-signed-pill">Signed in</span>
              </div>

              {signupNote ? <p className="form-note checkout-banner-note">{signupNote}</p> : null}

              <form
                className="checkout-form"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  setOrderStage("submitting");
                  setError(null);
                  const result = await placeOrder({
                    phone: String(form.get("phone") ?? ""),
                    city: String(form.get("city") ?? ""),
                    address: String(form.get("address") ?? ""),
                    notes: String(form.get("notes") ?? ""),
                    paymentMethod: method,
                    items: items.map((item) => ({
                      productId: item.productId,
                      quantity: item.quantity,
                      options: item.options ?? [],
                    })),
                  });
                  if (result.error || !result.orderId) {
                    setOrderStage("idle");
                    setError(result.error ?? "Could not place the order.");
                    return;
                  }
                  setOrderStage("redirecting");
                  clear();
                  router.push(`/orders/${result.orderId}`);
                }}
              >
                <div className="checkout-section">
                  <div className="checkout-section-head">
                    <span className="checkout-step-num">01</span>
                    <div>
                      <h2>Delivery details</h2>
                      <p>Where should we send your order?</p>
                    </div>
                  </div>

                  <div className="checkout-field-row">
                    <label>
                      Phone
                      <input
                        name="phone"
                        required
                        minLength={6}
                        autoComplete="tel"
                        placeholder="+961 81 247 794"
                        defaultValue={profile.phone ?? ""}
                      />
                    </label>
                    <label>
                      City
                      <input
                        name="city"
                        required
                        minLength={2}
                        autoComplete="address-level2"
                        placeholder="City or area"
                      />
                    </label>
                  </div>

                  <label>
                    Full address
                    <textarea
                      name="address"
                      required
                      minLength={4}
                      autoComplete="street-address"
                      placeholder="Street, building, floor, apartment, and nearest landmark"
                    />
                  </label>

                  <label>
                    Delivery notes
                    <textarea
                      name="notes"
                      maxLength={500}
                      placeholder="Optional — preferred delivery time or instructions"
                    />
                  </label>
                </div>

                {paymentSection}

                {error ? (
                  <p className="checkout-error-box" role="alert">
                    {error}
                  </p>
                ) : null}

                <button className="lime-button checkout-submit-btn" type="submit" disabled={pending}>
                  {pending
                    ? "Confirming order…"
                    : `Confirm order · ${formatMoney(totalCents, brand.currency)} →`}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="checkout-mode-switch" role="tablist" aria-label="Checkout method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={checkoutMode === "account"}
                  data-active={checkoutMode === "account"}
                  onClick={() => {
                    setCheckoutMode("account");
                    setError(null);
                  }}
                >
                  <strong>Sign in / Register</strong>
                  <span>Track orders in your account</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={checkoutMode === "guest"}
                  data-active={checkoutMode === "guest"}
                  onClick={() => {
                    setCheckoutMode("guest");
                    setError(null);
                  }}
                >
                  <strong>Continue as guest</strong>
                  <span>No account needed — we&apos;ll contact you back</span>
                </button>
              </div>

              {checkoutMode === "account" ? (
                <div className="checkout-auth-wrap">
                  <CustomerAuth title="Sign in to continue" configured={configured} />
                  <div className="checkout-guest-cta">
                    <div>
                      <span>Prefer not to sign in?</span>
                      <p>
                        Continue as a guest with just your name, phone number, email, and address — our team will
                        contact you back to confirm.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="dark-button"
                      onClick={() => {
                        setCheckoutMode("guest");
                        setError(null);
                      }}
                    >
                      Continue as guest →
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="checkout-identity" data-tone="guest">
                    <div className="checkout-avatar" aria-hidden="true">
                      <GuestIcon />
                    </div>
                    <div className="checkout-identity-copy">
                      <strong>Checking out as a guest</strong>
                      <span>Fill in your details below and we&apos;ll reach out to confirm your delivery.</span>
                    </div>
                    <button
                      type="button"
                      className="checkout-switch-link"
                      onClick={() => {
                        setCheckoutMode("account");
                        setError(null);
                      }}
                    >
                      Sign in instead
                    </button>
                  </div>

                  <form
                    className="checkout-form"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      const form = new FormData(event.currentTarget);
                      setOrderStage("submitting");
                      setError(null);
                      const result = await placeGuestOrder({
                        fullName: String(form.get("fullName") ?? ""),
                        email: String(form.get("email") ?? ""),
                        phone: String(form.get("phone") ?? ""),
                        city: String(form.get("city") ?? ""),
                        address: String(form.get("address") ?? ""),
                        notes: String(form.get("notes") ?? ""),
                        paymentMethod: method,
                        items: items.map((item) => ({
                          productId: item.productId,
                          quantity: item.quantity,
                          options: item.options ?? [],
                        })),
                      });
                      if (result.error || !result.orderId) {
                        setOrderStage("idle");
                        setError(result.error ?? "Could not place the order.");
                        return;
                      }
                      setOrderStage("redirecting");
                      clear();
                      router.push(`/orders/${result.orderId}`);
                    }}
                  >
                    <div className="checkout-section">
                      <div className="checkout-section-head">
                        <span className="checkout-step-num">01</span>
                        <div>
                          <h2>Contact &amp; delivery details</h2>
                          <p>We&apos;ll use these details to contact you back and deliver your order.</p>
                        </div>
                      </div>

                      <div className="checkout-field-row">
                        <label>
                          Full name
                          <input
                            name="fullName"
                            required
                            minLength={2}
                            maxLength={80}
                            autoComplete="name"
                            placeholder="Your full name"
                          />
                        </label>
                        <label>
                          Email
                          <input
                            name="email"
                            type="email"
                            required
                            maxLength={160}
                            autoComplete="email"
                            placeholder="you@example.com"
                          />
                        </label>
                      </div>

                      <div className="checkout-field-row">
                        <label>
                          Phone number
                          <input
                            name="phone"
                            required
                            minLength={6}
                            maxLength={40}
                            autoComplete="tel"
                            placeholder="+961 81 247 794"
                          />
                        </label>
                        <label>
                          City
                          <input
                            name="city"
                            required
                            minLength={2}
                            maxLength={80}
                            autoComplete="address-level2"
                            placeholder="City or area"
                          />
                        </label>
                      </div>

                      <label>
                        Full address
                        <textarea
                          name="address"
                          required
                          minLength={4}
                          maxLength={240}
                          autoComplete="street-address"
                          placeholder="Street, building, floor, apartment, and nearest landmark"
                        />
                      </label>

                      <label>
                        Delivery notes
                        <textarea
                          name="notes"
                          maxLength={500}
                          placeholder="Optional — preferred call time or delivery instructions"
                        />
                      </label>
                    </div>

                    {paymentSection}

                    {error ? (
                      <p className="checkout-error-box" role="alert">
                        {error}
                      </p>
                    ) : null}

                    <button
                      className="lime-button checkout-submit-btn"
                      type="submit"
                      disabled={pending || !configured}
                    >
                      {!configured
                        ? "Connect Supabase to place orders"
                        : pending
                          ? "Confirming order…"
                          : `Confirm order · ${formatMoney(totalCents, brand.currency)} →`}
                    </button>
                  </form>
                </>
              )}
            </>
          )}
        </div>

        <aside className="checkout-summary">
          <div className="cart-summary-accent" aria-hidden="true" />
          <div className="checkout-summary-head">
            <div>
              <p className="eyebrow">Order summary</p>
              <span className="checkout-summary-count">
                {count} {count === 1 ? "item" : "items"}
              </span>
            </div>
            <Link href="/cart" className="checkout-edit-link">
              Edit bag
            </Link>
          </div>

          <ul className="checkout-summary-items">
            {items.map((item) => {
              const key = cartLineKey(item.productId, item.options ?? []);
              const product = productMap.get(item.productId);
              const thumb = product?.imageUrl ?? null;
              const optionsText = optionLabel(item.options ?? []);

              return (
                <li key={key} className="checkout-summary-item">
                  <div className="checkout-item-thumb">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb}
                        alt={productAltText(item)}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <Mark size={18} />
                    )}
                    <span className="checkout-item-qty">{item.quantity}</span>
                  </div>
                  <div className="checkout-item-info">
                    <strong>{item.name}</strong>
                    {optionsText ? <em>{optionsText}</em> : <em>{item.category}</em>}
                  </div>
                  <span className="checkout-item-price">
                    {formatMoney(item.priceCents * item.quantity, brand.currency)}
                  </span>
                </li>
              );
            })}
          </ul>

          <dl className="cart-summary-rows">
            <div>
              <dt>Items ({count})</dt>
              <dd>{formatMoney(totalCents, brand.currency)}</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>{paymentLabel(method)}</dd>
            </div>
            <div>
              <dt>Online card fee</dt>
              <dd className="cart-free-tag">None</dd>
            </div>
          </dl>

          <div className="cart-summary-total">
            <span>Estimated total</span>
            <strong>{formatMoney(totalCents, brand.currency)}</strong>
          </div>

          <p className="checkout-summary-footnote">
            Shown from your cart. The store confirms the final price when the order is saved.
          </p>
        </aside>
      </section>

      {orderStage !== "idle" ? (
        <div
          className="checkout-processing-backdrop"
          role="status"
          aria-live="assertive"
          aria-busy={orderStage === "submitting"}
        >
          <div className="checkout-processing-card" data-stage={orderStage}>
            <div className="checkout-processing-emblem" aria-hidden="true">
              {orderStage === "redirecting" ? (
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <>
                  <span className="checkout-spinner-ring" />
                  <Mark size={26} />
                </>
              )}
            </div>
            <p className="eyebrow">
              {orderStage === "redirecting" ? "Order confirmed" : "Processing order"}
            </p>
            <h2>
              {orderStage === "redirecting"
                ? "You’re all set!"
                : "Confirming your order…"}
            </h2>
            <p className="checkout-processing-copy">
              {orderStage === "redirecting"
                ? "Opening your order summary now. We will contact you shortly to arrange delivery."
                : "Reserving your items and saving your delivery details. Please hold on for a moment."}
            </p>
            <div className="checkout-processing-bar" aria-hidden="true">
              <span />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
