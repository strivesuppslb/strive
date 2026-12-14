"use client";

import type { Product } from "@repo/commerce";
import { formatMoney, optionPriceCents } from "@repo/commerce";
import { useCart } from "@/components/cart-provider";
import { useState } from "react";

export function AddToCart({ product, currency }: { product: Product; currency: string }) {
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const groups = product.options ?? [];
  const soldOut = product.stock < 1;
  const missing = groups.some((group) => !choices[group.group]);
  const selected = groups
    .filter((group) => choices[group.group])
    .map((group) => ({ group: group.group, value: choices[group.group] }));
  const priceCents = optionPriceCents(product.priceCents, groups, selected);

  return (
    <form
      className="buy-box"
      onSubmit={(event) => {
        event.preventDefault();
        if (missing) return;
        addItem(
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            priceCents,
            category: product.category,
            options: groups.map((group) => ({ group: group.group, value: choices[group.group] })),
          },
          quantity,
        );
        setAdded(true);
      }}
    >
      <p className="price-xl">{formatMoney(priceCents, currency)}</p>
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
                    onChange={() => setChoices((current) => ({ ...current, [group.group]: value.name }))}
                  />
                  {value.name}
                  {value.priceCents != null ? <em>{formatMoney(value.priceCents, currency)}</em> : null}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      ) : null}
      <label>
        Quantity
        <input
          type="number"
          min={1}
          max={Math.min(20, product.stock)}
          value={quantity}
          disabled={soldOut}
          onChange={(event) => setQuantity(Number(event.target.value))}
        />
      </label>
      <button className="lime-button" type="submit" disabled={soldOut || missing}>
        {soldOut ? "Out of stock" : missing ? "Choose options" : "Add to cart"}
      </button>
      {added ? <p className="quiet">Added. The price is confirmed when you place the order.</p> : null}
    </form>
  );
}
