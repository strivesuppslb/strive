"use client";

import * as Flags from "country-flag-icons/react/3x2";
import { CALLING_CODES, type CallingCode } from "./calling-codes";
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";

type FlagComponent = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
const FLAG_MAP = Flags as unknown as Record<string, FlagComponent | undefined>;

function CountryFlag({ iso }: { iso: string }) {
  const Flag = FLAG_MAP[iso];
  if (!Flag) {
    return (
      <span className="phone-flag-fallback" aria-hidden="true">
        {iso}
      </span>
    );
  }
  return <Flag className="phone-flag" aria-hidden={true} />;
}

const DEFAULT_COUNTRY: CallingCode =
  CALLING_CODES.find((c) => c.iso === "LB") ?? CALLING_CODES[0];

const ALIASES: Record<string, string[]> = {
  AE: ["uae", "dubai", "emirates"],
  GB: ["uk", "britain", "england"],
  US: ["usa", "america"],
  SA: ["ksa", "saudi"],
  LB: ["leb", "beirut"],
};

export function PhoneField() {
  const [selected, setSelected] = useState<CallingCode>(DEFAULT_COUNTRY);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CALLING_CODES;
    const stripped = q.replace(/^\+/, "");
    return CALLING_CODES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso.toLowerCase().includes(q) ||
        c.dial.includes(q) ||
        c.dial.replace(/^\+/, "").includes(stripped) ||
        (ALIASES[c.iso]?.some((alias) => alias.includes(q)) ?? false),
    );
  }, [query]);

  return (
    <div className="phone-field" ref={containerRef}>
      <span>Phone</span>
      <input type="hidden" name="countryIso" value={selected.iso} />

      <div className="phone-control" data-open={open}>
        <button
          type="button"
          className="phone-country-trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Country code ${selected.name} ${selected.dial}`}
          onClick={() => {
            setOpen((current) => !current);
            setQuery("");
          }}
        >
          <CountryFlag iso={selected.iso} />
          <span className="phone-dial">{selected.dial}</span>
          <svg
            className="phone-chevron"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M6 9l6 6 6-6"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <input
          className="phone-number-input"
          name="nationalNumber"
          inputMode="tel"
          autoComplete="tel-national"
          required
          placeholder="81 247 794"
          aria-label="Phone number"
        />
      </div>

      {open ? (
        <div className="phone-dropdown" role="dialog" aria-label="Choose country code">
          <div className="phone-search-wrap">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
              <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              ref={searchRef}
              type="search"
              className="phone-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search country or code…"
              aria-label="Search country"
            />
          </div>

          <ul className="phone-list" role="listbox" aria-label="Countries">
            {filtered.length === 0 ? (
              <li className="phone-empty">No matching country</li>
            ) : (
              filtered.map((country) => {
                const active = country.iso === selected.iso;
                return (
                  <li key={country.iso} role="option" aria-selected={active}>
                    <button
                      type="button"
                      className="phone-option"
                      data-active={active}
                      onClick={() => {
                        setSelected(country);
                        setOpen(false);
                      }}
                    >
                      <CountryFlag iso={country.iso} />
                      <span className="phone-option-name">{country.name}</span>
                      <span className="phone-option-dial">{country.dial}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
