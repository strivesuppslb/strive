"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type MenuLink = { href: string; label: string; imageUrl?: string | null };

export function MenuDropdowns({
  menus,
}: {
  menus: { label: string; items: MenuLink[] }[];
}) {
  const visible = menus.filter((menu) => menu.items.length > 0);
  const [open, setOpen] = useState<string | null>(null);
  const [alignRight, setAlignRight] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(null);
    }
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (visible.length === 0) return null;

  return (
    <div className="menu-dropdowns" ref={root}>
      {visible.map((menu) => {
        const isOpen = open === menu.label;
        return (
          <div className="menu-dropdown" key={menu.label} data-open={isOpen}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={(event) => {
                if (isOpen) {
                  setOpen(null);
                  return;
                }
                const rect = event.currentTarget.getBoundingClientRect();
                setAlignRight(rect.left + 236 > window.innerWidth);
                setOpen(menu.label);
              }}
            >
              <span>{menu.label}</span>
              <svg className="menu-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path
                  d="M2.5 4.5 6 8l3.5-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            {isOpen ? (
              <div className="menu-dropdown-panel" data-align={alignRight ? "right" : "left"}>
                {menu.items.map((item) => (
                  <Link key={item.href} href={item.href} onClick={() => setOpen(null)}>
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
    </div>
  );
}
