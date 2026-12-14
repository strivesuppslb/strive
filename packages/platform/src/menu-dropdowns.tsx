"use client";

import { useEffect, useRef, useState } from "react";

export type MenuLink = { href: string; label: string; imageUrl?: string | null };

export function MenuDropdowns({
  menus,
}: {
  menus: { label: string; items: MenuLink[] }[];
}) {
  const visible = menus.filter((menu) => menu.items.length > 0);
  const [open, setOpen] = useState<string | null>(null);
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
      {visible.map((menu) => (
        <div className="menu-dropdown" key={menu.label} data-open={open === menu.label}>
          <button
            type="button"
            aria-expanded={open === menu.label}
            onClick={() => setOpen((current) => (current === menu.label ? null : menu.label))}
          >
            {menu.label}
          </button>
          {open === menu.label ? (
            <div className="menu-dropdown-panel">
              {menu.items.map((item) => (
                <a key={item.href} href={item.href} onClick={() => setOpen(null)}>
                  {item.imageUrl ? <img src={item.imageUrl} alt="" /> : null}
                  {item.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
