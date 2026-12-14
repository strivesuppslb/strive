"use client";

import { cartLineKey, type CartLine } from "@repo/commerce";
import { browserBrandSlug } from "./browser-config";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type CartContextValue = {
  items: CartLine[];
  count: number;
  totalCents: number;
  addItem: (item: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQuantity: (lineKey: string, quantity: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const storageKey = `cart:${browserBrandSlug()}`;
  const [items, setItems] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKey);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as CartLine[];
        if (Array.isArray(parsed)) {
          setItems(parsed.map((line) => ({ ...line, options: line.options ?? [] })));
        }
      } catch {
        window.localStorage.removeItem(storageKey);
      }
    }
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (ready) window.localStorage.setItem(storageKey, JSON.stringify(items));
  }, [items, ready, storageKey]);

  const value = useMemo<CartContextValue>(() => {
    return {
      items,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      totalCents: items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
      addItem(item, quantity = 1) {
        const options = item.options ?? [];
        const key = cartLineKey(item.productId, options);
        setItems((current) => {
          const existing = current.find((line) => cartLineKey(line.productId, line.options ?? []) === key);
          if (!existing) return [...current, { ...item, options, quantity }];
          return current.map((line) =>
            cartLineKey(line.productId, line.options ?? []) === key
              ? { ...line, quantity: Math.min(20, line.quantity + quantity) }
              : line,
          );
        });
      },
      setQuantity(lineKey, quantity) {
        setItems((current) =>
          quantity <= 0
            ? current.filter((line) => cartLineKey(line.productId, line.options ?? []) !== lineKey)
            : current.map((line) =>
                cartLineKey(line.productId, line.options ?? []) === lineKey
                  ? { ...line, quantity: Math.min(20, quantity) }
                  : line,
              ),
        );
      },
      clear() {
        setItems([]);
      },
    };
  }, [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}
