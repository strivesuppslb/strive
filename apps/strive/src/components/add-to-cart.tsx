"use client";

import type { Product, SelectedOption } from "@repo/commerce";
import { cartLineKey, formatMoney, optionLabel, optionPriceCents } from "@repo/commerce";
import { useCart } from "@/components/cart-provider";
import Link from "next/link";
import { useState } from "react";

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 8h11l-.8 11H7.3L6.5 8Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M9 8V7a3 3 0 0 1 6 0v1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 13l4 4L19 7"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AddToCart({ product, currency }: { product: Product; currency: string }) {
  const { items, count, addItem, setQuantity } = useCart();
  const groups = product.options ?? [];
  const soldOut = product.stock < 1;
  const maxQty = Math.min(20, Math.max(1, product.stock));

  const [pickedChoices, setPickedChoices] = useState<Record<string, string> | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const productLines = items.filter((line) => line.productId === product.id);

  const choices: Record<string, string> = (() => {
    if (pickedChoices !== null) return pickedChoices;
    const derived: Record<string, string> = {};
    for (const group of groups) {
      if (group.values.length === 1) {
        derived[group.group] = group.values[0].name;
      }
    }
    const existingOptions = productLines[0]?.options;
    if (existingOptions && existingOptions.length > 0) {
      for (const opt of existingOptions) {
        derived[opt.group] = opt.value;
      }
    }
    return derived;
  })();

  const missing = groups.some((group) => !choices[group.group]);
  const selected: SelectedOption[] = groups
    .filter((group) => choices[group.group])
    .map((group) => ({ group: group.group, value: choices[group.group] }));
  const priceCents = optionPriceCents(product.priceCents, groups, selected);
  const lineKey = cartLineKey(product.id, selected);
  const cartLine = !missing
    ? productLines.find((line) => cartLineKey(line.productId, line.options ?? []) === lineKey) ?? null
    : null;

  const otherLines = productLines.filter(
    (line) => cartLineKey(line.productId, line.options ?? []) !== lineKey,
  );

  function handleAdd() {
    if (soldOut || missing) return;
    setLimitHit(false);
    addItem(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        priceCents,
        category: product.category,
        options: selected,
      },
      1,
    );
  }

  return (
    <div className="buy-box">
      <div className="buy-price-row">
        <p className="price-xl">{formatMoney(priceCents, currency)}</p>
        {cartLine ? (
          <span className="in-cart-pill">
            <CheckIcon />
            Added to cart
          </span>
        ) : null}
      </div>

      {groups.length > 0 ? (
        <div className="product-options">
          {groups.map((group) => (
            <fieldset key={group.group}>
              <legend>{group.group}</legend>
              {group.values.map((value) => (
                <label key={value.name} data-active={choices[group.group] === value.name}>
                  <input
                    type="radio"
                    name={group.group}
                    checked={choices[group.group] === value.name}
                    onChange={() => {
                      setLimitHit(false);
                      setPickedChoices({ ...choices, [group.group]: value.name });
                    }}
                  />
                  {value.name}
                  {value.priceCents != null ? <em>{formatMoney(value.priceCents, currency)}</em> : null}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      ) : null}

      {cartLine ? (
        <div className="in-cart-box" role="region" aria-label="Cart quantity controls">
          <div className="in-cart-controls">
            <div className="in-cart-qty-field" aria-live="polite">
              <span>Quantity</span>
              <strong>{cartLine.quantity}</strong>
            </div>

            <div className="in-cart-pm" role="group" aria-label={`Adjust quantity for ${product.name}`}>
              <button
                type="button"
                className="in-cart-btn"
                data-remove={cartLine.quantity === 1}
                aria-label={cartLine.quantity === 1 ? `Remove ${product.name} from cart` : "Decrease quantity"}
                onClick={() => {
                  setLimitHit(false);
                  setQuantity(lineKey, cartLine.quantity - 1);
                }}
              >
                {cartLine.quantity === 1 ? <TrashIcon /> : "−"}
              </button>
              <button
                type="button"
                className="in-cart-btn"
                data-plus="true"
                aria-label="Increase quantity"
                onClick={() => {
                  if (cartLine.quantity >= maxQty) {
                    setLimitHit(true);
                    return;
                  }
                  setLimitHit(false);
                  setQuantity(lineKey, Math.min(maxQty, cartLine.quantity + 1));
                }}
              >
                +
              </button>
            </div>
          </div>

          <div className="in-cart-foot">
            <span className="in-cart-subtotal">
              Subtotal: <b>{formatMoney(cartLine.priceCents * cartLine.quantity, currency)}</b>
            </span>
            <div className="in-cart-foot-actions">
              <button
                type="button"
                className="in-cart-remove"
                onClick={() => {
                  setLimitHit(false);
                  setQuantity(lineKey, 0);
                }}
              >
                Remove
              </button>
              <Link href="/cart" className="in-cart-bag-link">
                View bag ({count}) →
              </Link>
            </div>
          </div>

          {limitHit && cartLine.quantity >= maxQty ? (
            <p className="in-cart-limit">Maximum available quantity reached.</p>
          ) : null}
        </div>
      ) : (
        <button
          className="lime-button buy-add-btn"
          type="button"
          disabled={soldOut || missing}
          onClick={handleAdd}
        >
          {soldOut ? (
            "Out of stock"
          ) : missing ? (
            "Choose options to add"
          ) : (
            <>
              <BagIcon />
              Add to cart
            </>
          )}
        </button>
      )}

      {otherLines.length > 0 ? (
        <div className="in-cart-others">
          <span>Also in your bag:</span>
          <div>
            {otherLines.map((line) => {
              const key = cartLineKey(line.productId, line.options ?? []);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    const next: Record<string, string> = {};
                    for (const opt of line.options ?? []) {
                      next[opt.group] = opt.value;
                    }
                    setPickedChoices(next);
                  }}
                >
                  {optionLabel(line.options ?? [])} · {line.quantity}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
