"use client";

import { ProductCard } from "@/components/product-card";
import type { CatalogGroup, Product } from "@repo/commerce";
import { useEffect, useMemo, useRef, useState } from "react";

type SortMode = "featured" | "price-asc" | "price-desc" | "name-asc";

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "name-asc", label: "Name: A–Z" },
];

function SortDropdown({
  value,
  isOpen,
  onToggle,
  onClose,
  onChange,
}: {
  value: SortMode;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onChange: (next: SortMode) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const current = SORT_OPTIONS.find((opt) => opt.value === value) ?? SORT_OPTIONS[0];

  useEffect(() => {
    if (!isOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        onClose();
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <div className="sf-dropdown" ref={containerRef} data-open={isOpen}>
      <button
        type="button"
        className="sf-dropdown-trigger"
        data-active={value !== "featured"}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={onToggle}
      >
        <span className="sf-dropdown-label">Sort</span>
        <strong className="sf-dropdown-value">{current.label}</strong>
        <ChevronIcon />
      </button>

      {isOpen ? (
        <div className="sf-dropdown-panel" role="listbox" aria-label="Sort products">
          <div className="sf-dropdown-list">
            {SORT_OPTIONS.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="sf-dropdown-option"
                  data-selected={isSelected}
                  onClick={() => {
                    onChange(option.value);
                    onClose();
                  }}
                >
                  <span className="sf-option-name">{option.label}</span>
                  <span className="sf-option-right">
                    {isSelected ? <CheckIcon /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
      <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg className="sf-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2.5 4.5 6 8l3.5-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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

function CloseIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4 4l8 8M12 4 4 12"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function matchesProduct(
  product: Product,
  groups: CatalogGroup[],
  selected: Record<string, string>,
  needle: string,
  ignoreGroupSlug?: string,
) {
  const matchesGroup = groups.every((group) => {
    if (group.slug === ignoreGroupSlug) return true;
    const slug = selected[group.slug];
    if (!slug) return true;
    return product.terms?.some((term) => term.groupSlug === group.slug && term.slug === slug);
  });
  if (!matchesGroup) return false;
  if (!needle) return true;
  return (
    product.name.toLowerCase().includes(needle) ||
    product.category.toLowerCase().includes(needle) ||
    product.description.toLowerCase().includes(needle) ||
    Boolean(product.terms?.some((term) => term.name.toLowerCase().includes(needle)))
  );
}

function FilterDropdown({
  group,
  selectedSlug,
  counts,
  totalCount,
  isOpen,
  onToggle,
  onClose,
  onSelect,
}: {
  group: CatalogGroup;
  selectedSlug: string | undefined;
  counts: Map<string, number>;
  totalCount: number;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (slug: string | null) => void;
}) {
  const [filterText, setFilterText] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedTerm = selectedSlug
    ? group.terms.find((term) => term.slug === selectedSlug)
    : undefined;

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        onClose();
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  const termNeedle = filterText.trim().toLowerCase();
  const filteredTerms = termNeedle
    ? group.terms.filter((term) => term.name.toLowerCase().includes(termNeedle))
    : group.terms;

  return (
    <div className="sf-dropdown" ref={containerRef} data-open={isOpen}>
      <button
        type="button"
        className="sf-dropdown-trigger"
        data-active={Boolean(selectedTerm)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={() => {
          setFilterText("");
          onToggle();
        }}
      >
        <span className="sf-dropdown-label">{group.name}</span>
        <strong className="sf-dropdown-value">
          {selectedTerm ? selectedTerm.name : `All ${group.name.toLowerCase()}s`}
        </strong>
        <ChevronIcon />
      </button>

      {isOpen ? (
        <div className="sf-dropdown-panel" role="listbox" aria-label={`Filter by ${group.name}`}>
          {group.terms.length > 8 ? (
            <div className="sf-dropdown-search">
              <SearchIcon />
              <input
                ref={inputRef}
                type="search"
                value={filterText}
                placeholder={`Filter ${group.name.toLowerCase()}s…`}
                onChange={(event) => setFilterText(event.target.value)}
              />
            </div>
          ) : null}

          <div className="sf-dropdown-list">
            {!termNeedle ? (
              <button
                type="button"
                role="option"
                aria-selected={!selectedSlug}
                className="sf-dropdown-option"
                data-selected={!selectedSlug}
                onClick={() => {
                  onSelect(null);
                  onClose();
                }}
              >
                <span className="sf-option-name">All {group.name.toLowerCase()}s</span>
                <span className="sf-option-right">
                  <em>{totalCount}</em>
                  {!selectedSlug ? <CheckIcon /> : null}
                </span>
              </button>
            ) : null}

            {filteredTerms.length > 0 ? (
              filteredTerms.map((term) => {
                const count = counts.get(term.slug) ?? 0;
                const isSelected = selectedSlug === term.slug;
                return (
                  <button
                    key={term.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className="sf-dropdown-option"
                    data-selected={isSelected}
                    data-empty={count === 0 && !isSelected}
                    onClick={() => {
                      onSelect(isSelected ? null : term.slug);
                      onClose();
                    }}
                  >
                    <span className="sf-option-name">{term.name}</span>
                    <span className="sf-option-right">
                      <em>{count}</em>
                      {isSelected ? <CheckIcon /> : null}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="sf-dropdown-empty">No matching {group.name.toLowerCase()}s</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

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
  const [sortBy, setSortBy] = useState<SortMode>("featured");
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  const nonEmptyGroups = useMemo(() => {
    const usedTerms = new Set<string>();
    for (const product of products) {
      for (const term of product.terms ?? []) {
        usedTerms.add(`${term.groupSlug}:${term.slug}`);
      }
    }
    return groups
      .map((group) => ({
        ...group,
        terms: group.terms.filter(
          (term) =>
            usedTerms.has(`${group.slug}:${term.slug}`) ||
            initial[group.slug] === term.slug,
        ),
      }))
      .filter((group) => group.terms.length > 0);
  }, [groups, products, initial]);

  // Use Category (or first compact group <= 10 terms) as the quick horizontal pill bar;
  // render large groups like Brand (22 terms) as sleek searchable dropdowns.
  const primaryGroup = useMemo(() => {
    const categoryGroup = nonEmptyGroups.find(
      (group) => group.slug === "category" || group.name.toLowerCase() === "category",
    );
    if (categoryGroup) return categoryGroup;
    return nonEmptyGroups.find((group) => group.terms.length <= 10) ?? null;
  }, [nonEmptyGroups]);

  const dropdownGroups = useMemo(
    () => nonEmptyGroups.filter((group) => group.id !== primaryGroup?.id),
    [nonEmptyGroups, primaryGroup],
  );

  const needle = query.trim().toLowerCase();

  const visible = useMemo(() => {
    const filtered = products.filter((product) =>
      matchesProduct(product, nonEmptyGroups, selected, needle),
    );
    const list = [...filtered];
    if (sortBy === "price-asc") {
      list.sort((a, b) => a.priceCents - b.priceCents || a.name.localeCompare(b.name));
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => b.priceCents - a.priceCents || a.name.localeCompare(b.name));
    } else if (sortBy === "name-asc") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      // Featured & in-stock first, out-of-stock neatly at the end
      list.sort((a, b) => {
        const aInStock = a.stock > 0 ? 1 : 0;
        const bInStock = b.stock > 0 ? 1 : 0;
        if (aInStock !== bInStock) return bInStock - aInStock;
        const aFeat = a.featured ? 1 : 0;
        const bFeat = b.featured ? 1 : 0;
        if (aFeat !== bFeat) return bFeat - aFeat;
        return a.name.localeCompare(b.name);
      });
    }
    return list;
  }, [products, nonEmptyGroups, selected, needle, sortBy]);

  // Dynamic per-term counts so users know what's available under current selections
  const groupCounts = useMemo(() => {
    const map = new Map<string, { total: number; byTerm: Map<string, number> }>();
    for (const group of nonEmptyGroups) {
      const pool = products.filter((product) =>
        matchesProduct(product, nonEmptyGroups, selected, needle, group.slug),
      );
      const byTerm = new Map<string, number>();
      for (const product of pool) {
        for (const term of product.terms ?? []) {
          if (term.groupSlug === group.slug) {
            byTerm.set(term.slug, (byTerm.get(term.slug) ?? 0) + 1);
          }
        }
      }
      map.set(group.slug, { total: pool.length, byTerm });
    }
    return map;
  }, [products, nonEmptyGroups, selected, needle]);

  const activeChips = useMemo(() => {
    const chips: { key: string; groupSlug?: string; label: string; value: string }[] = [];
    for (const group of nonEmptyGroups) {
      const slug = selected[group.slug];
      if (!slug) continue;
      const term = group.terms.find((item) => item.slug === slug);
      if (term) {
        chips.push({ key: `${group.slug}:${term.slug}`, groupSlug: group.slug, label: group.name, value: term.name });
      }
    }
    if (query.trim()) {
      chips.push({ key: "query", label: "Search", value: `“${query.trim()}”` });
    }
    return chips;
  }, [nonEmptyGroups, selected, query]);

  const activeNames = activeChips
    .filter((chip) => chip.groupSlug)
    .map((chip) => chip.value);

  const heading = query.trim()
    ? `Search: “${query.trim()}”`
    : activeNames.length > 0
      ? activeNames.join(" · ")
      : "Shop Supplements";

  const lede = query.trim()
    ? `Showing authentic supplements in Lebanon matching “${query.trim()}”.`
    : activeNames.length > 0
      ? `Authentic ${activeNames.join(" · ")} supplements delivered across Lebanon — cash on delivery or Wish transfer.`
      : "Authentic whey protein, creatine monohydrate, pre-workout, and daily gym essentials delivered across Lebanon.";

  function clearAll() {
    setSelected({});
    setQuery("");
    setOpenDropdown(null);
  }

  const primaryCounts = primaryGroup ? groupCounts.get(primaryGroup.slug) : undefined;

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

      <div className="shop-filter-shell">
        {primaryGroup ? (
          <div
            className="sf-category-rail"
            role="group"
            aria-label={`Filter by ${primaryGroup.name}`}
          >
            <button
              type="button"
              className="sf-cat-pill"
              data-active={!selected[primaryGroup.slug]}
              onClick={() => setSelected((current) => clear(current, primaryGroup.slug))}
            >
              <span>All</span>
              <em>{primaryCounts?.total ?? products.length}</em>
            </button>
            {primaryGroup.terms.map((term) => {
              const count = primaryCounts?.byTerm.get(term.slug) ?? 0;
              const isActive = selected[primaryGroup.slug] === term.slug;
              return (
                <button
                  key={term.id}
                  type="button"
                  className="sf-cat-pill"
                  data-active={isActive}
                  data-empty={count === 0 && !isActive}
                  onClick={() =>
                    setSelected((current) =>
                      current[primaryGroup.slug] === term.slug
                        ? clear(current, primaryGroup.slug)
                        : { ...current, [primaryGroup.slug]: term.slug },
                    )
                  }
                >
                  <span>{term.name}</span>
                  <em>{count}</em>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="sf-toolbar">
          <div className="sf-search">
            <SearchIcon />
            <input
              type="search"
              aria-label="Search supplements"
              value={query}
              placeholder="Search products, flavors, brands…"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <button
                type="button"
                className="sf-search-clear"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <CloseIcon />
              </button>
            ) : null}
          </div>

          <div className="sf-toolbar-controls">
            {dropdownGroups.map((group) => {
              const stats = groupCounts.get(group.slug);
              return (
                <FilterDropdown
                  key={group.id}
                  group={group}
                  selectedSlug={selected[group.slug]}
                  counts={stats?.byTerm ?? new Map()}
                  totalCount={stats?.total ?? products.length}
                  isOpen={openDropdown === group.slug}
                  onToggle={() =>
                    setOpenDropdown((current) => (current === group.slug ? null : group.slug))
                  }
                  onClose={() => setOpenDropdown(null)}
                  onSelect={(slug) =>
                    setSelected((current) =>
                      slug ? { ...current, [group.slug]: slug } : clear(current, group.slug),
                    )
                  }
                />
              );
            })}

            <SortDropdown
              value={sortBy}
              isOpen={openDropdown === "__sort__"}
              onToggle={() =>
                setOpenDropdown((current) => (current === "__sort__" ? null : "__sort__"))
              }
              onClose={() => setOpenDropdown(null)}
              onChange={setSortBy}
            />
          </div>
        </div>

        {activeChips.length > 0 ? (
          <div className="sf-active-bar" aria-label="Active filters">
            <div className="sf-active-chips">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="sf-active-chip"
                  onClick={() => {
                    if (chip.groupSlug) {
                      setSelected((current) => clear(current, chip.groupSlug!));
                    } else {
                      setQuery("");
                    }
                  }}
                >
                  <span>{chip.label}:</span>
                  <b>{chip.value}</b>
                  <CloseIcon />
                </button>
              ))}
            </div>
            <button type="button" className="sf-clear-all" onClick={clearAll}>
              Clear all
            </button>
          </div>
        ) : null}
      </div>

      {visible.length > 0 ? (
        <div className="product-grid">
          {visible.map((product) => (
            <ProductCard key={product.id} product={product} currency={currency} />
          ))}
        </div>
      ) : (
        <div className="sf-empty-state">
          <p className="eyebrow">No results</p>
          <h2>No supplements match your current filters</h2>
          <p>Try clearing a filter or searching for another brand or category.</p>
          <button type="button" className="lime-button" onClick={clearAll}>
            Reset all filters
          </button>
        </div>
      )}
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
