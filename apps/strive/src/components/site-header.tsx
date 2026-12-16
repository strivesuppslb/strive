"use client";

import { AccountNav } from "@repo/platform/account-nav";
import { MenuDropdowns, type MenuLink } from "@repo/platform/menu-dropdowns";
import { MenuSearch, type MenuSearchProduct } from "@repo/platform/menu-search";
import { useHeaderSession } from "@repo/platform/use-header-session";
import { useCart } from "@/components/cart-provider";
import { BrandLockup } from "@/components/mark";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";

export function SiteHeader({
  brandId,
  products,
  currency,
  menus,
}: {
  brandId: string;
  products: MenuSearchProduct[];
  currency: string;
  menus: { label: string; items: MenuLink[] }[];
}) {
  const { accountName, isAdmin } = useHeaderSession(brandId);
  const { count } = useCart();
  const pathname = usePathname();
  const [openedAtPath, setOpenedAtPath] = useState<string | null>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(menus[0]?.label ?? null);
  const drawerId = useId();
  const visibleMenus = menus.filter((menu) => menu.items.length > 0);
  const mobileOpen = openedAtPath === pathname;

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenedAtPath(null);
    }
    function onResize() {
      if (window.innerWidth >= 768) setOpenedAtPath(null);
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [mobileOpen]);

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Link
            href="/"
            className="wordmark"
            aria-label="Strive home"
            onClick={() => setOpenedAtPath(null)}
          >
            <BrandLockup tone="light" />
          </Link>

          <nav aria-label="Primary" className="site-nav">
            <div className="desktop-nav">
              <Link href="/shop" className="nav-link">
                Shop
              </Link>
              <MenuDropdowns menus={visibleMenus} />
            </div>

            <div className="nav-actions">
              <MenuSearch products={products} currency={currency} />
              <AccountNav name={accountName} isAdmin={isAdmin} />
              <Link
                href="/cart"
                className="cart-link"
                data-has-items={count > 0}
                aria-label={`Cart, ${count} items`}
                onClick={() => setOpenedAtPath(null)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M6.5 8h11l-.8 11H7.3L6.5 8Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M9 8V7a3 3 0 0 1 6 0v1"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
                <em key={count} className="cart-badge">
                  {count}
                </em>
              </Link>
              <button
                type="button"
                className="header-icon mobile-menu-toggle"
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileOpen}
                aria-controls={drawerId}
                onClick={() => setOpenedAtPath((current) => (current === pathname ? null : pathname))}
              >
                {mobileOpen ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M6 6l12 12M18 6 6 18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M4 7h16M4 12h16M4 17h16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </button>
            </div>
          </nav>
        </div>
      </header>

      {mobileOpen ? (
        <>
          <button
            type="button"
            className="mobile-nav-backdrop"
            aria-label="Close navigation menu"
            onClick={() => setOpenedAtPath(null)}
          />
          <nav id={drawerId} className="mobile-nav-drawer" aria-label="Mobile navigation">
            <div className="mobile-nav-inner">
              <Link
                href="/shop"
                className="mobile-nav-primary"
                onClick={() => setOpenedAtPath(null)}
              >
                <span>Shop all supplements</span>
                <span aria-hidden="true">→</span>
              </Link>

              {visibleMenus.map((menu) => {
                const expanded = openGroup === menu.label;
                return (
                  <div className="mobile-nav-group" key={menu.label} data-open={expanded}>
                    <button
                      type="button"
                      className="mobile-nav-group-btn"
                      aria-expanded={expanded}
                      onClick={() =>
                        setOpenGroup((current) => (current === menu.label ? null : menu.label))
                      }
                    >
                      <span>{menu.label}</span>
                      <svg
                        className="menu-chevron"
                        width="14"
                        height="14"
                        viewBox="0 0 12 12"
                        aria-hidden="true"
                      >
                        <path
                          d="M2.5 4.5 6 8l3.5-3.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>

                    {expanded ? (
                      <div className="mobile-nav-items">
                        {menu.items.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            className="mobile-nav-item"
                            onClick={() => setOpenedAtPath(null)}
                          >
                            {item.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.imageUrl} alt="" loading="lazy" decoding="async" />
                            ) : null}
                            <span>{item.label}</span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              <div className="mobile-nav-footer">
                <Link
                  href="/account"
                  className="ghost-button"
                  onClick={() => setOpenedAtPath(null)}
                >
                  {accountName ? `Account (${accountName.split(" ")[0]})` : "Sign in / Account"}
                </Link>
                {isAdmin ? (
                  <Link
                    href="/dashboard"
                    className="dark-button"
                    onClick={() => setOpenedAtPath(null)}
                  >
                    Dashboard →
                  </Link>
                ) : (
                  <Link
                    href="/cart"
                    className="lime-button"
                    onClick={() => setOpenedAtPath(null)}
                  >
                    View bag ({count}) →
                  </Link>
                )}
              </div>
            </div>
          </nav>
        </>
      ) : null}
    </>
  );
}
