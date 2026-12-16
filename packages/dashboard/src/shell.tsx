"use client";

import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

function iconFor(href: string): IconName {
  if (href === "/dashboard") return "overview";
  if (href.startsWith("/dashboard/products")) return "box";
  if (href.startsWith("/dashboard/catalog")) return "catalog";
  if (href.startsWith("/dashboard/promos")) return "tag";
  if (href.startsWith("/dashboard/orders")) return "receipt";
  if (href.startsWith("/dashboard/users")) return "users";
  return "overview";
}

export function DashboardShell({
  brandName,
  nav,
  onSignOut,
  children,
}: {
  brandName: string;
  nav: { href: string; label: string; active: boolean }[];
  onSignOut: () => void;
  children: ReactNode;
}) {
  return (
    <div className="cms">
      <aside className="cms-side">
        <div className="cms-brand">
          <span className="cms-mark" aria-hidden="true">
            A
          </span>
          <div>
            <strong>{brandName}</strong>
            <span>Admin</span>
          </div>
        </div>
        <nav className="cms-nav" aria-label="Dashboard">
          {nav.map((item) => (
            <a key={item.href} href={item.href} data-active={item.active}>
              <Icon name={iconFor(item.href)} />
              {item.label}
            </a>
          ))}
        </nav>
        <div className="cms-side-foot">
          <a href="/">
            <Icon name="store" />
            View store
          </a>
          <button type="button" onClick={onSignOut}>
            <Icon name="logout" />
            Sign out
          </button>
        </div>
      </aside>
      <main className="cms-main">{children}</main>
    </div>
  );
}
