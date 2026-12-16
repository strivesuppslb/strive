"use client";

import { ProductCard } from "@/components/product-card";
import type { CatalogGroup, Product } from "@repo/commerce";
import { useState } from "react";

export function ShopBrowser({
  products,
  currency,
  groups,
  initial,
  initialQuery = "",
}: {
  products: Product[];
  currency: string;
  groups: CatalogGroup[];
  initial: Record<string, string>;
  initialQuery?: string;
}) {
  const [selected, setSelected] = useState<Record<string, string>>(() => pick(groups, initial));
  const [query, setQuery] = useState(initialQuery);

  const needle = query.trim().toLowerCase();

  const visible = products.filter((product) => {
    const matchesGroup = groups.every((group) => {
      const slug = selected[group.slug];
      if (!slug) return true;
      return product.terms?.some((term) => term.groupSlug === group.slug && term.slug === slug);
    });
    if (!matchesGroup) return false;
    if (!needle) return true;
    return (
      product.name.toLowerCase().includes(needle) ||
      product.category.toLowerCase().includes(needle) ||
      product.description.toLowerCase().includes(needle)
    );
  });

  const active = groups.flatMap((group) =>
    group.terms.filter((term) => selected[group.slug] === term.slug).map((term) => term.name),
  );

  const heading = query.trim()
    ? `Search: “${query.trim()}”`
    : active.length > 0
      ? active.join(" · ")
      : "Shop Supplements";

  const lede = query.trim()
    ? `Showing authentic supplements in Lebanon matching “${query.trim()}”.`
    : active.length > 0
      ? `Authentic ${active.join(" · ")} supplements in stock across Lebanon — cash on delivery or Wish transfer.`
      : "Authentic whey protein, creatine monohydrate, pre-workout, and daily gym essentials delivered across Lebanon.";

  return (
    <section className="page shop-page">
      <div className="shop-intro">
        <div>
          <p className="eyebrow">Shop · Lebanon</p>
          <h1>{heading}</h1>
          <p className="lede">{lede}</p>
        </div>
        <p className="shop-count">
          {visible.length} {visible.length === 1 ? "product" : "products"}
        </p>
      </div>
      {query.trim() ? (
        <div className="filters">
          <button type="button" data-active="true" onClick={() => setQuery("")}>
            Clear search “{query.trim()}” ×
          </button>
        </div>
      ) : null}
      {groups.map((group) =>
        group.terms.length === 0 ? null : (
          <div key={group.id} className="filters" role="group" aria-label={`Filter by ${group.name}`}>
            <button
              type="button"
              data-active={!selected[group.slug]}
              onClick={() => setSelected((current) => clear(current, group.slug))}
            >
              All {group.name}
            </button>
            {group.terms.map((term) => (
              <button
                key={term.id}
                type="button"
                data-active={selected[group.slug] === term.slug}
                onClick={() =>
                  setSelected((current) =>
                    current[group.slug] === term.slug
                      ? clear(current, group.slug)
                      : { ...current, [group.slug]: term.slug },
                  )
                }
              >
                {term.name}
              </button>
            ))}
          </div>
        ),
      )}
      <div className="product-grid">
        {visible.map((product) => (
          <ProductCard key={product.id} product={product} currency={currency} />
        ))}
      </div>
    </section>
  );
}

function pick(groups: CatalogGroup[], initial: Record<string, string>) {
  const next: Record<string, string> = {};
  for (const group of groups) {
    const value = initial[group.slug];
    if (value && group.terms.some((term) => term.slug === value)) next[group.slug] = value;
  }
  return next;
}

function clear(current: Record<string, string>, slug: string) {
  const next = { ...current };
  delete next[slug];
  return next;
}
