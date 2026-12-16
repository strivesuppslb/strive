"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

type BarPhase = "idle" | "loading" | "finishing";

function NavigationProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [phase, setPhase] = useState<BarPhase>("idle");
  const [progress, setProgress] = useState(0);

  const phaseRef = useRef<BarPhase>("idle");
  const prevRouteRef = useRef(routeKey);
  const trickleTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (trickleTimerRef.current !== null) {
      window.clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const complete = useCallback(() => {
    if (phaseRef.current === "idle") return;
    clearTimers();
    phaseRef.current = "finishing";
    setPhase("finishing");
    setProgress(100);

    finishTimerRef.current = window.setTimeout(() => {
      phaseRef.current = "idle";
      setPhase("idle");
      setProgress(0);
    }, 280);
  }, [clearTimers]);

  const start = useCallback(() => {
    clearTimers();
    phaseRef.current = "loading";
    setPhase("loading");
    setProgress(18);

    trickleTimerRef.current = window.setInterval(() => {
      setProgress((current) => {
        if (current >= 92) return current;
        const step = Math.max(1.2, (92 - current) * 0.18);
        return Math.min(92, current + step);
      });
    }, 180);

    safetyTimerRef.current = window.setTimeout(() => {
      complete();
    }, 10000);
  }, [clearTimers, complete]);

  useEffect(() => {
    if (prevRouteRef.current !== routeKey) {
      prevRouteRef.current = routeKey;
      const raf = window.requestAnimationFrame(() => complete());
      return () => window.cancelAnimationFrame(raf);
    }
  }, [routeKey, complete]);

  useEffect(() => {
    function onDocumentClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.hasAttribute("download")) return;
      if (anchor.target && anchor.target !== "_self") return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;

      let nextUrl: URL;
      try {
        nextUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (nextUrl.origin !== window.location.origin) return;
      if (
        nextUrl.pathname === window.location.pathname &&
        nextUrl.search === window.location.search
      ) {
        return;
      }

      start();
    }

    function onPopState() {
      start();
    }

    function onCustomStart() {
      start();
    }

    document.addEventListener("click", onDocumentClick, true);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("strive:navigation-start", onCustomStart);
    return () => {
      document.removeEventListener("click", onDocumentClick, true);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("strive:navigation-start", onCustomStart);
      clearTimers();
    };
  }, [start, clearTimers]);

  return (
    <div
      className="nav-progress"
      data-phase={phase}
      aria-hidden={phase === "idle"}
      role={phase === "idle" ? undefined : "progressbar"}
      aria-label={phase === "idle" ? undefined : "Loading page"}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
    >
      <div
        className="nav-progress-bar"
        style={{ transform: `scaleX(${progress / 100})` }}
      />
    </div>
  );
}

export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <NavigationProgressInner />
    </Suspense>
  );
}
