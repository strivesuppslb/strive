"use client";

import { ProductCard } from "@/components/product-card";
import type { CatalogGroup, Product } from "@repo/commerce";
import { useEffect, useState } from "react";

export function ShopBrowser({
  products,
  currency,
  groups,
  initial,
}: {
  products: Product[];
  currency: string;
  groups: CatalogGroup[];
  initial: Record<string, string>;
}) {
  const [selected, setSelected] = useState<Record<string, string>>(() => pick(groups, initial));
  useEffect(() => {
    setSelected(pick(groups, initial));
  }, [groups, initial]);

  const visible = products.filter((product) =>
    groups.every((group) => {
      const slug = selected[group.slug];
      if (!slug) return true;
      return product.terms?.some((term) => term.groupSlug === group.slug && term.slug === slug);
    }),
  );
  const active = groups.flatMap((group) =>
    group.terms.filter((term) => selected[group.slug] === term.slug).map((term) => term.name),
  );

  return (
    <section className="page shop-page">
      <div className="shop-intro">
        <div>
          <p className="eyebrow">Shop</p>
          <h1>{active.length > 0 ? active.join(" · ") : "Shop"}</h1>
          <p className="lede">
            {active.length > 0 ? active.join(" · ") : "Protein, pre-workout, creatine, and everything on the counter."}
          </p>
        </div>
        <p className="shop-count">
          {visible.length} {visible.length === 1 ? "product" : "products"}
        </p>
      </div>
      {groups.map((group) =>
        group.terms.length === 0 ? null : (
          <div key={group.id} className="filters">
            <button type="button" data-active={!selected[group.slug]} onClick={() => setSelected((current) => clear(current, group.slug))}>
              All {group.name}
            </button>
            {group.terms.map((term) => (
              <button
                key={term.id}
                type="button"
                data-active={selected[group.slug] === term.slug}
                onClick={() =>
                  setSelected((current) =>
                    current[group.slug] === term.slug ? clear(current, group.slug) : { ...current, [group.slug]: term.slug },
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
