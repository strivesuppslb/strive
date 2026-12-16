"use client";

import Link from "next/link";
import { useRef } from "react";

export function HomeHero() {
  const sectionRef = useRef<HTMLElement>(null);

  function handlePointerMove(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    const el = sectionRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty("--hero-mx", `${x.toFixed(2)}%`);
    el.style.setProperty("--hero-my", `${y.toFixed(2)}%`);
  }

  function handlePointerLeave() {
    const el = sectionRef.current;
    if (!el) return;
    el.style.setProperty("--hero-mx", "50%");
    el.style.setProperty("--hero-my", "32%");
  }

  return (
    <section
      ref={sectionRef}
      className="hero"
      aria-label="Strive Performance Nutrition"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Sunlit architectural white background layers */}
      <div className="hero-bg" aria-hidden="true">
        <div className="hero-grid" />
        <div className="hero-aura" />
        <div className="hero-spotlight" />
        {/* Sculpted translucent ascending monoliths echoing the Strive stripes */}
        <div className="hero-monoliths">
          <span className="hero-monolith hero-monolith-1" />
          <span className="hero-monolith hero-monolith-2" />
          <span className="hero-monolith hero-monolith-3" />
          <span className="hero-monolith hero-monolith-4" />
        </div>
        <div className="hero-vignette" />
      </div>

      {/* Centered foreground composition */}
      <div className="hero-inner">
        {/* Top-center symbol logo only: the 4 slanted ascending stripes */}
        <div className="hero-emblem" aria-hidden="true">
          <span className="hero-emblem-orbit" />
          <span className="hero-emblem-disc" />
          <svg
            className="hero-mark"
            width="82"
            height="58"
            viewBox="0 0 88 64"
            fill="none"
          >
            <defs>
              <linearGradient id="heroStripeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#86f20a" />
                <stop offset="100%" stopColor="#5bc800" />
              </linearGradient>
            </defs>
            <g fill="url(#heroStripeGrad)" transform="skewX(-12)">
              <rect className="hero-bar hero-bar-1" x="8" y="48" width="12" height="12" rx="1.8" />
              <rect className="hero-bar hero-bar-2" x="26" y="32" width="12" height="28" rx="1.8" />
              <rect className="hero-bar hero-bar-3" x="44" y="16" width="12" height="44" rx="1.8" />
              <rect className="hero-bar hero-bar-4" x="62" y="2" width="14" height="58" rx="1.8" />
            </g>
          </svg>
        </div>

        <p className="hero-kicker">
          <span className="hero-kicker-dot" aria-hidden="true" />
          Performance Nutrition · Lebanon
        </p>

        <h1 className="hero-title">
          <span className="hero-title-line">Rise past</span>
          <span className="hero-title-accent">
            <span className="hero-title-accent-text">every limit.</span>
          </span>
        </h1>

        <p className="hero-desc">
          Every session is a chance to outgrow yesterday. Authentic whey protein, creatine,
          pre-workouts, and daily essentials from the world’s most trusted brands — stocked fresh
          and delivered across Lebanon.
        </p>

        <div className="hero-actions">
          <Link href="/shop" className="hero-cta">
            <span className="hero-cta-sheen" aria-hidden="true" />
            <span className="hero-cta-label">Shop Now</span>
            <span className="hero-cta-badge" aria-hidden="true">
              <svg
                className="hero-cta-arrow"
                width="15"
                height="15"
                viewBox="0 0 16 16"
                fill="none"
              >
                <path
                  d="M3.25 8h9.5M8.75 3.75 13 8l-4.25 4.25"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </Link>
        </div>
      </div>

      {/* Bottom centered footer rail & subtle scroll indicator */}
      <div className="hero-foot">
        <div className="hero-pillars" aria-label="Store highlights">
          <span>100% Authentic</span>
          <i aria-hidden="true" />
          <span>Nationwide Lebanon</span>
          <i aria-hidden="true" />
          <span>Cash or Wish Transfer</span>
        </div>
        <div className="hero-scroll" aria-hidden="true">
          <span className="hero-scroll-track">
            <span className="hero-scroll-pulse" />
          </span>
        </div>
      </div>
    </section>
  );
}
