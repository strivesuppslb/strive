"use client";

import { AccountNav } from "@repo/platform/account-nav";
import { MenuDropdowns, type MenuLink } from "@repo/platform/menu-dropdowns";
import { MenuSearch, type MenuSearchProduct } from "@repo/platform/menu-search";
import { useCart } from "@/components/cart-provider";
import Link from "next/link";

export function SiteHeader({
  accountName,
  products,
  currency,
  menus,
}: {
  accountName: string | null;
  products: MenuSearchProduct[];
  currency: string;
  menus: { label: string; items: MenuLink[] }[];
}) {
  const { count } = useCart();

  return (
    <header className="site-header">
      <Link href="/" className="wordmark" aria-label="Strive home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="brand-logo" src="/brand/strive-logo.jpg" alt="Strive" />
      </Link>
      <nav>
        <Link href="/shop">Shop</Link>
        <MenuDropdowns menus={menus} />
        <Link href="/#how">How to order</Link>
        <MenuSearch products={products} currency={currency} />
        <AccountNav name={accountName} />
        <Link href="/cart" className="cart-link" aria-label={`Cart, ${count} items`}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M6.5 8h11l-.8 11H7.3L6.5 8Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M9 8V7a3 3 0 0 1 6 0v1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <em>{count}</em>
        </Link>
      </nav>
    </header>
  );
}
