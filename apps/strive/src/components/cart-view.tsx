"use client";

import { cartLineKey, formatMoney, optionLabel, type Product } from "@repo/commerce";
import { useCart } from "@/components/cart-provider";
import { Mark } from "@/components/mark";
import { ProductCard } from "@/components/product-card";
import { productAltText } from "@/lib/seo";
import Link from "next/link";

export function CartView({
  currency,
  products,
  quickLinks = [],
}: {
  currency: string;
  products: Product[];
  quickLinks?: { label: string; href: string }[];
}) {
  const { items, count, totalCents, setQuantity, clear } = useCart();
  const productMap = new Map(products.map((product) => [product.id, product]));
  const inCartIds = new Set(items.map((item) => item.productId));
  const suggestions = products
    .filter((product) => product.stock > 0 && !inCartIds.has(product.id))
    .slice(0, 4);

  if (items.length === 0) {
    return (
      <div className="cart-empty-wrap">
        <section className="cart-empty-hero">
          <div className="cart-empty-emblem" aria-hidden="true">
            <Mark size={38} />
          </div>
          <p className="eyebrow">Shopping bag · 0 items</p>
          <h1>Your stack is empty</h1>
          <p className="cart-empty-copy">
            Start with your daily staples — protein, creatine, pre-workout, or wellness basics. Order online and pay
            cash on delivery or by Wish transfer.
          </p>
          <div className="cart-empty-actions">
            <Link className="lime-button" href="/shop">
              Shop all formulas →
            </Link>
            <Link className="ghost-button" href="/">
              Back to home
            </Link>
          </div>
          {quickLinks.length > 0 ? (
            <div className="cart-quick-links">
              <span>Jump straight to</span>
              <div>
                {quickLinks.map((link) => (
                  <Link key={link.href} href={link.href}>
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {suggestions.length > 0 ? (
          <section className="cart-suggestions">
            <div className="section-head">
              <div>
                <p className="eyebrow">Popular starters</p>
                <h2>Build your stack</h2>
              </div>
              <Link href="/shop">View all →</Link>
            </div>
            <div className="product-grid">
              {suggestions.map((product) => (
                <ProductCard key={product.id} product={product} currency={currency} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  return (
    <div className="cart-filled-wrap">
      <div className="cart-page-head">
        <div>
          <p className="eyebrow">Shopping bag</p>
          <h1>Your stack</h1>
        </div>
        <div className="cart-head-meta">
          <span className="shop-count">
            {count} {count === 1 ? "item" : "items"}
          </span>
          <Link className="cart-continue" href="/shop">
            ← Continue shopping
          </Link>
          <button type="button" className="cart-clear-btn" onClick={clear}>
            Clear bag
          </button>
        </div>
      </div>

      <section className="cart-layout">
        <ul className="cart-item-list">
          {items.map((item) => {
            const key = cartLineKey(item.productId, item.options ?? []);
            const product = productMap.get(item.productId);
            const thumb = product?.imageUrl ?? null;
            const maxQty = product ? Math.min(20, Math.max(1, product.stock)) : 20;
            const optionsText = optionLabel(item.options ?? []);

            return (
              <li key={key} className="cart-item-card">
                <Link href={`/product/${item.slug}`} className="cart-item-thumb">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumb}
                      alt={productAltText(item)}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="cart-item-placeholder" aria-hidden="true">
                      <Mark size={26} />
                    </span>
                  )}
                </Link>

                <div className="cart-item-details">
                  <div className="cart-item-top">
                    <span className="cart-item-cat">{item.category}</span>
                    <button
                      type="button"
                      className="cart-remove-btn"
                      onClick={() => setQuantity(key, 0)}
                      aria-label={`Remove ${item.name}`}
                    >
                      Remove
                    </button>
                  </div>

                  <Link href={`/product/${item.slug}`} className="cart-item-name">
                    {item.name}
                  </Link>

                  {item.options && item.options.length > 0 ? (
                    <div className="cart-item-options" aria-label={optionsText}>
                      {item.options.map((opt) => (
                        <span key={`${opt.group}-${opt.value}`}>
                          {opt.group}: <b>{opt.value}</b>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="cart-item-bottom">
                    <div className="qty-stepper" role="group" aria-label={`Quantity for ${item.name}`}>
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => setQuantity(key, item.quantity - 1)}
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={item.quantity >= maxQty}
                        onClick={() => setQuantity(key, Math.min(maxQty, item.quantity + 1))}
                      >
                        +
                      </button>
                    </div>

                    <div className="cart-item-price">
                      {item.quantity > 1 ? <em>{formatMoney(item.priceCents, currency)} each</em> : null}
                      <strong>{formatMoney(item.priceCents * item.quantity, currency)}</strong>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <aside className="cart-summary">
          <div className="cart-summary-accent" aria-hidden="true" />
          <p className="eyebrow">Order summary</p>
          <dl className="cart-summary-rows">
            <div>
              <dt>Items ({count})</dt>
              <dd>{formatMoney(totalCents, currency)}</dd>
            </div>
            <div>
              <dt>Payment options</dt>
              <dd>Cash / Wish transfer</dd>
            </div>
            <div>
              <dt>Online card fee</dt>
              <dd className="cart-free-tag">None</dd>
            </div>
          </dl>

          <div className="cart-summary-total">
            <span>Estimated total</span>
            <strong>{formatMoney(totalCents, currency)}</strong>
          </div>

          <Link className="lime-button cart-checkout-btn" href="/checkout">
            Proceed to checkout →
          </Link>

          <ul className="cart-summary-perks">
            <li>Sign in, register, or continue as a guest on the next step</li>
            <li>Pay cash on delivery or by Wish transfer at checkout</li>
            <li>Final price is confirmed when you place the order</li>
          </ul>
        </aside>
      </section>

      {suggestions.length > 0 ? (
        <section className="cart-suggestions">
          <div className="section-head">
            <div>
              <p className="eyebrow">Round it out</p>
              <h2>Complete your stack</h2>
            </div>
            <Link href="/shop">View all →</Link>
          </div>
          <div className="product-grid">
            {suggestions.map((product) => (
              <ProductCard key={product.id} product={product} currency={currency} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
