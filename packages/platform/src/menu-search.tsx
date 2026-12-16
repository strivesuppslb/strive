"use client";

import { formatMoney } from "@repo/commerce";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { searchProducts, type MenuSearchProduct } from "./search";

export type { MenuSearchProduct };

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 16.5 20 20.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function MenuSearch({
  products,
  currency,
  kicker = "Search the counter",
  placeholder = "Whey, creatine, ABE...",
  picks = ["Applied Nutrition", "Rule One", "MuscleTech", "Creatine", "Pre-workout"],
}: {
  products: MenuSearchProduct[];
  currency: string;
  kicker?: string;
  placeholder?: string;
  picks?: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);
  const listId = useId();
  const results = searchProducts(products, query);
  const preview = query.trim() ? results : products.slice(0, 4);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    field.current?.focus();
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;
      if (root.current?.contains(target) || panel.current?.contains(target)) return;
      setOpen(false);
    }
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  return (
    <div className="menu-search" ref={root} data-open={open}>
      <button
        className="header-icon"
        type="button"
        aria-label="Search"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
      >
        <SearchIcon />
      </button>
      {open && mounted
        ? createPortal(
        <>
          <button className="menu-search-scrim" type="button" aria-label="Close search" onClick={() => setOpen(false)} />
          <div className="menu-search-panel" ref={panel}>
            <div className="menu-search-head">
              <p className="menu-search-kicker">{kicker}</p>
              <button
                className="menu-search-close"
                type="button"
                aria-label="Close search"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
            <label className="menu-search-field">
              <SearchIcon />
              <input
                ref={field}
                value={query}
                placeholder={placeholder}
                aria-label="Search products"
                aria-controls={listId}
                aria-activedescendant={preview[active] ? `${listId}-${preview[active].slug}` : undefined}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setOpen(false);
                    return;
                  }
                  if (event.key === "ArrowDown" && preview.length > 0) {
                    event.preventDefault();
                    setActive((current) => Math.min(preview.length - 1, current + 1));
                  }
                  if (event.key === "ArrowUp" && preview.length > 0) {
                    event.preventDefault();
                    setActive((current) => Math.max(0, current - 1));
                  }
                  if (event.key === "Enter" && preview[active]) {
                    event.preventDefault();
                    setOpen(false);
                    window.dispatchEvent(new Event("strive:navigation-start"));
                    router.push(`/product/${preview[active].slug}`);
                  }
                }}
              />
            </label>
            {query.trim() ? null : (
              <div className="menu-search-picks">
                {picks.map((pick) => (
                  <button key={pick} type="button" onClick={() => setQuery(pick)}>
                    {pick}
                  </button>
                ))}
              </div>
            )}
            {query.trim() && results.length === 0 ? (
              <p className="menu-search-empty">Nothing under that name.</p>
            ) : (
              <ul className="menu-search-results" id={listId} role="listbox">
                {preview.map((product, index) => (
                  <li key={product.slug}>
                    <Link
                      id={`${listId}-${product.slug}`}
                      role="option"
                      aria-selected={index === active}
                      data-active={index === active}
                      href={`/product/${product.slug}`}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => setOpen(false)}
                    >
                      {product.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={product.imageUrl} alt="" loading="lazy" decoding="async" />
                      ) : (
                        <span className="menu-search-thumb" />
                      )}
                      <span>
                        <strong>{product.name}</strong>
                        <em>{product.category}</em>
                      </span>
                      <b>{formatMoney(product.priceCents, currency)}</b>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>,
        document.body,
      )
        : null}
    </div>
  );
}
