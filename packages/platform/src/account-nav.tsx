"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "./supabase/browser";
import { useRouter } from "next/navigation";

function ProfileIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5.2 19.2c1.4-3 3.8-4.4 6.8-4.4s5.4 1.4 6.8 4.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AccountNav({ name, isAdmin = false }: { name: string | null; isAdmin?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!name) {
    return (
      <Link href="/account" className="header-icon" aria-label="Account">
        <ProfileIcon />
      </Link>
    );
  }

  return (
    <div className="account-menu" ref={menu}>
      <button
        className="header-icon"
        type="button"
        aria-label="Account"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <ProfileIcon />
      </button>
      {open ? (
        <div className="account-menu-panel">
          <Link href="/account" onClick={() => setOpen(false)}>
            Profile
          </Link>
          {isAdmin ? (
            <Link href="/dashboard" onClick={() => setOpen(false)}>
              Dashboard
            </Link>
          ) : null}
          <button
            type="button"
            onClick={async () => {
              setOpen(false);
              const supabase = createClient();
              await supabase.auth.signOut();
              router.refresh();
              router.push("/");
            }}
          >
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
