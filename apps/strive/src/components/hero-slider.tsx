"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

export type HeroSlide = {
  id: string;
  tabLabel: string;
  kicker: string;
  title: string;
  description: string;
  price?: string | null;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  imageUrl: string;
  imageAlt: string;
  tag?: string;
  tagHref?: string;
};

const AUTOPLAY_MS = 6000;

export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const total = slides.length;

  const go = useCallback(
    (next: number) => {
      if (total <= 1) return;
      setIndex(((next % total) + total) % total);
    },
    [total],
  );

  useEffect(() => {
    if (paused || total <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % total);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused, total]);

  if (total === 0) return null;

  const current = slides[index] ?? slides[0];

  return (
    <section
      className="hs"
      aria-roledescription="carousel"
      aria-label="Featured highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(index + 1);
        if (event.key === "ArrowLeft") go(index - 1);
      }}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        if (touchStartX.current == null) return;
        const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(delta) > 40) {
          go(delta < 0 ? index + 1 : index - 1);
        }
      }}
    >
      <div className="hs-left">
        <div className="hs-copy" key={current.id}>
          <div className="hs-meta">
            <span className="hs-count">
              {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
            </span>
            <span className="hs-kicker">{current.kicker}</span>
            {current.price ? <span className="hs-price">{current.price}</span> : null}
          </div>

          <h1 className="hs-title">{current.title}</h1>
          <div className="hs-rule" aria-hidden="true" />
          <p className="hs-desc">{current.description}</p>

          <div className="hs-actions">
            <Link className="lime-button" href={current.ctaHref}>
              {current.ctaLabel} →
            </Link>
            {current.secondaryLabel && current.secondaryHref ? (
              <a className="hs-link" href={current.secondaryHref}>
                {current.secondaryLabel}
              </a>
            ) : null}
          </div>
        </div>

        {total > 1 ? (
          <div className="hs-nav">
            <div className="hs-bars" role="tablist" aria-label="Choose slide">
              {slides.map((slide, idx) => {
                const active = idx === index;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Slide ${idx + 1}: ${slide.tabLabel}`}
                    className="hs-bar"
                    data-active={active}
                    onClick={() => go(idx)}
                  >
                    <span
                      className="hs-bar-fill"
                      key={active ? `${slide.id}-on` : slide.id}
                      data-paused={paused}
                    />
                  </button>
                );
              })}
            </div>

            <div className="hs-arrows">
              <button type="button" onClick={() => go(index - 1)} aria-label="Previous slide">
                ←
              </button>
              <button type="button" onClick={() => go(index + 1)} aria-label="Next slide">
                →
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="hs-right">
        <div className="hs-blade" aria-hidden="true" />
        <div className="hs-curtain">
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              className="hs-slide"
              data-active={idx === index}
              aria-hidden={idx !== index}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.imageUrl}
                alt={slide.imageAlt}
                loading={idx === 0 ? "eager" : "lazy"}
                fetchPriority={idx === 0 ? "high" : "auto"}
                decoding="async"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
