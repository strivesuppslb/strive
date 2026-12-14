"use client";

import { cartLineKey, formatMoney, optionLabel } from "@repo/commerce";
import { useCart } from "@/components/cart-provider";
import Link from "next/link";

export function CartView({ currency }: { currency: string }) {
  const { items, totalCents, setQuantity } = useCart();

  if (items.length === 0) {
    return (
      <section className="empty-state">
        <p className="eyebrow">Cart</p>
        <h1>Nothing in the bag yet.</h1>
        <Link className="lime-button" href="/shop">
          Shop the line
        </Link>
      </section>
    );
  }

  return (
    <section className="cart-layout">
      <div>
        <p className="eyebrow">Cart</p>
        <h1>Your stack</h1>
        <ul className="cart-lines">
          {items.map((item) => (
            <li key={cartLineKey(item.productId, item.options ?? [])}>
              <div>
                <Link href={`/product/${item.slug}`}>{item.name}</Link>
                <span>{[item.category, optionLabel(item.options ?? [])].filter(Boolean).join(" · ")}</span>
              </div>
              <label>
                Qty
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={item.quantity}
                  onChange={(event) =>
                    setQuantity(cartLineKey(item.productId, item.options ?? []), Number(event.target.value))
                  }
                />
              </label>
              <strong>{formatMoney(item.priceCents * item.quantity, currency)}</strong>
            </li>
          ))}
        </ul>
      </div>
      <aside className="summary-card">
        <span>Subtotal</span>
        <strong>{formatMoney(totalCents, currency)}</strong>
        <p>You sign in on the next step. Pay cash on delivery or by transfer. No card payment.</p>
        <Link className="lime-button" href="/checkout">
          Checkout
        </Link>
      </aside>
    </section>
  );
}
