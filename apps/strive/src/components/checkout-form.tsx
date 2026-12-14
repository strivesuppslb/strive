"use client";

import { cartLineKey, formatMoney, optionLabel, paymentLabel, type Brand, type Profile } from "@repo/commerce";
import { CustomerAuth } from "@repo/platform/customer-auth";
import { useCart } from "@/components/cart-provider";
import { placeOrder } from "@repo/platform/actions/store";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function CheckoutForm({
  profile,
  brand,
  configured,
}: {
  profile: Profile | null;
  brand: Brand;
  configured: boolean;
}) {
  const { items, totalCents, clear } = useCart();
  const router = useRouter();
  const [method, setMethod] = useState<"cash" | "transfer">("cash");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [signupNote, setSignupNote] = useState<string | null>(null);

  useEffect(() => {
    const notice = sessionStorage.getItem("verify-email-notice");
    if (!notice) return;
    sessionStorage.removeItem("verify-email-notice");
    setSignupNote(
      notice === "sent"
        ? "We sent a verification email. You can place this order before you open it."
        : "Your account is ready. The verification email could not be sent yet.",
    );
  }, []);

  if (items.length === 0) {
    return (
      <section className="empty-state">
        <h1>Your cart is empty.</h1>
        <a className="lime-button" href="/shop">
          Back to the shop
        </a>
      </section>
    );
  }

  return (
    <section className="checkout-layout">
      <div>
        <p className="eyebrow">Checkout</p>
        <h1>Place the order</h1>
        {profile ? (
          <form
            className="checkout-form"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setPending(true);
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
              setPending(false);
              if (result.error || !result.orderId) {
                setError(result.error ?? "Could not place the order.");
                return;
              }
              clear();
              router.push(`/orders/${result.orderId}`);
            }}
          >
            <p className="quiet">Ordering as {profile.fullName}. {profile.email}</p>
            {signupNote ? <p className="form-note">{signupNote}</p> : null}
            <label>
              Phone
              <input name="phone" required minLength={6} autoComplete="tel" defaultValue={profile.phone ?? ""} />
            </label>
            <label>
              City
              <input name="city" required minLength={2} autoComplete="address-level2" />
            </label>
            <label>
              Address
              <textarea name="address" required minLength={4} autoComplete="street-address" />
            </label>
            <fieldset>
              <legend>Payment</legend>
              {(["cash", "transfer"] as const).map((value) => (
                <label key={value} className="pay-option" data-active={method === value}>
                  <input
                    type="radio"
                    name="payment"
                    checked={method === value}
                    onChange={() => setMethod(value)}
                  />
                  <span>{paymentLabel(value)}</span>
                </label>
              ))}
            </fieldset>
            {method === "cash" ? (
              <p className="note">Have the total ready. We collect cash when the order is delivered.</p>
            ) : (
              <p className="note">{brand.transferInstructions}</p>
            )}
            <label>
              Notes
              <textarea name="notes" maxLength={500} placeholder="Optional" />
            </label>
            {error ? <p className="form-error">{error}</p> : null}
            <button className="lime-button" type="submit" disabled={pending}>
              {pending ? "Placing order" : "Place order"}
            </button>
          </form>
        ) : (
          <CustomerAuth title="Sign in to place this order" configured={configured} />
        )}
      </div>
      <aside className="summary-card">
        <span>Order</span>
        <ul>
          {items.map((item) => (
            <li key={cartLineKey(item.productId, item.options ?? [])}>
              <span>
                {item.quantity}× {item.name}
                {optionLabel(item.options ?? []) ? ` (${optionLabel(item.options ?? [])})` : ""}
              </span>
              <span>{formatMoney(item.priceCents * item.quantity, brand.currency)}</span>
            </li>
          ))}
        </ul>
        <strong>{formatMoney(totalCents, brand.currency)}</strong>
        <p>Shown from your cart. The store confirms the price when the order is saved.</p>
      </aside>
    </section>
  );
}
