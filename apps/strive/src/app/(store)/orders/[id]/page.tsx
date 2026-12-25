import {
  STORE_INSTAGRAM_HANDLE,
  STORE_INSTAGRAM_URL,
  STORE_PHONE_DISPLAY,
  STORE_WHATSAPP_HREF,
  WISH_PHONE_DISPLAY,
  WISH_PHONE_HREF,
} from "@/lib/contact";
import { getBrand, getGuestOrder, getOrder, getSessionProfile } from "@/lib/data";
import { formatMoney, formatOrderDateTime, paymentLabel, statusLabel } from "@repo/commerce";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Receipt",
  description: "View your Strive Lebanon order confirmation and delivery details.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [brand, profile, jar] = await Promise.all([getBrand(), getSessionProfile(), cookies()]);
  const guestToken = jar.get(`guest_order_${id}`)?.value ?? "";

  const order = profile
    ? (await getOrder(id)) ?? (guestToken ? await getGuestOrder(id, guestToken) : null)
    : guestToken
      ? await getGuestOrder(id, guestToken)
      : null;

  if (!order) notFound();

  const isGuestReceipt = Boolean(order.isGuest);

  return (
    <section className="page order-confirm-page">
      <div className="order-confirm-hero">
        <div className="order-confirm-check" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <path
              d="M5 13l4 4L19 7"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="order-confirm-head">
          <p className="eyebrow">
            Order #{order.id.slice(0, 8).toUpperCase()} ·{" "}
            <time dateTime={order.createdAt}>{formatOrderDateTime(order.createdAt)}</time>
          </p>
          <h1>{isGuestReceipt ? "Order Confirmed" : statusLabel(order.status)}</h1>
          {isGuestReceipt ? (
            <p className="lede">
              Thank you, <b>{order.customerName}</b>! Your order is confirmed and we will contact you soon at{" "}
              <b>{order.phone}</b>
              {order.email ? (
                <>
                  {" "}
                  or <b>{order.email}</b>
                </>
              ) : null}{" "}
              to coordinate delivery.
            </p>
          ) : (
            <p className="lede">
              {paymentLabel(order.paymentMethod)}. Nothing was charged on this site.
              {order.paymentMethod === "transfer"
                ? ` ${brand.transferInstructions}`
                : " Have the cash ready for delivery."}
            </p>
          )}
        </div>
      </div>

      {order.paymentMethod === "transfer" ? (
        <div className="note wise-note order-guest-note">
          <p>
            <b>Wish transfer number:</b>{" "}
            <a className="inline-contact-link" href={WISH_PHONE_HREF}>
              {WISH_PHONE_DISPLAY}
            </a>{" "}
            — send your order number (<b>#{order.id.slice(0, 8).toUpperCase()}</b>) and transfer receipt on WhatsApp
            so we can pack your order right away.
          </p>
          <div className="wise-note-links">
            <a href={STORE_WHATSAPP_HREF} target="_blank" rel="noreferrer">
              Send receipt on WhatsApp ({STORE_PHONE_DISPLAY})
            </a>
          </div>
        </div>
      ) : isGuestReceipt ? (
        <p className="note order-guest-note">
          <b>{paymentLabel(order.paymentMethod)}:</b> Nothing was charged on this site. Have the total ready in cash
          when your order arrives.
        </p>
      ) : null}

      <article className="order-receipt-card">
        <div className="order-receipt-accent" aria-hidden="true" />
        <div className="order-receipt-grid">
          <div>
            <span className="order-receipt-label">Customer</span>
            <p className="order-receipt-value">
              <b>{order.customerName}</b>
            </p>
            <p className="order-receipt-sub">{order.phone}</p>
            {order.email ? <p className="order-receipt-sub">{order.email}</p> : null}
          </div>
          <div>
            <span className="order-receipt-label">Delivery address</span>
            <p className="order-receipt-value">{order.city}</p>
            <p className="order-receipt-sub">{order.address}</p>
            {order.notes ? <p className="order-receipt-sub">Notes: {order.notes}</p> : null}
          </div>
          <div>
            <span className="order-receipt-label">Payment</span>
            <p className="order-receipt-value">{paymentLabel(order.paymentMethod)}</p>
            <p className="order-receipt-sub">
              {isGuestReceipt ? "Confirmed · We will contact you" : `Status: ${statusLabel(order.status)}`}
            </p>
            <p className="order-receipt-sub">
              Ordered{" "}
              <time dateTime={order.createdAt}>{formatOrderDateTime(order.createdAt)}</time>
            </p>
          </div>
        </div>

        <ul className="order-receipt-items">
          {order.items.map((item) => (
            <li key={item.id}>
              <span>
                <b>{item.quantity}×</b> {item.productName}
              </span>
              <strong>{formatMoney(item.unitPriceCents * item.quantity, brand.currency)}</strong>
            </li>
          ))}
        </ul>

        {order.promoCode && (order.discountCents ?? 0) > 0 ? (
          <dl className="cart-summary-rows order-receipt-breakdown">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatMoney(order.subtotalCents ?? order.totalCents + (order.discountCents ?? 0), brand.currency)}</dd>
            </div>
            <div>
              <dt>
                Promo ({order.promoCode}
                {order.promoDiscountPercent ? ` · -${order.promoDiscountPercent}%` : ""})
              </dt>
              <dd className="cart-free-tag">-{formatMoney(order.discountCents ?? 0, brand.currency)}</dd>
            </div>
          </dl>
        ) : null}

        <div className="order-receipt-total">
          <span>Order total</span>
          <strong>{formatMoney(order.totalCents, brand.currency)}</strong>
        </div>
      </article>

      <p className="quiet order-help-line">
        Need anything? Contact us on{" "}
        <a className="inline-contact-link" href={STORE_WHATSAPP_HREF} target="_blank" rel="noreferrer">
          WhatsApp ({STORE_PHONE_DISPLAY})
        </a>{" "}
        or{" "}
        <a
          className="inline-contact-link"
          href={STORE_INSTAGRAM_URL}
          target="_blank"
          rel="noreferrer"
        >
          {STORE_INSTAGRAM_HANDLE}
        </a>
        .
      </p>

      <div className="order-confirm-actions">
        {profile ? (
          <>
            <Link className="lime-button" href="/account">
              All orders
            </Link>
            <Link className="ghost-button" href="/shop">
              Continue shopping
            </Link>
          </>
        ) : (
          <>
            <Link className="lime-button" href="/shop">
              Continue shopping →
            </Link>
            <Link className="ghost-button" href="/account">
              Create an account
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
