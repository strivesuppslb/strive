export function Mark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.72} viewBox="0 0 88 64" aria-hidden="true">
      <g fill="currentColor" transform="skewX(-12)">
        <rect x="8" y="48" width="12" height="12" rx="1.5" />
        <rect x="26" y="32" width="12" height="28" rx="1.5" />
        <rect x="44" y="16" width="12" height="44" rx="1.5" />
        <rect x="62" y="2" width="14" height="58" rx="1.5" />
      </g>
    </svg>
  );
}

export function BrandLockup({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <span className="brand-lockup" data-tone={tone}>
      <span className="brand-lockup-bars" aria-hidden="true">
        <Mark size={30} />
      </span>
      <span className="brand-lockup-word">STRIVE</span>
    </span>
  );
}
