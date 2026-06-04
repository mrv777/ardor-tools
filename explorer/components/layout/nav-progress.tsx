"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Global navigation progress bar. A thin accent bar pinned to the top of the
 * viewport that appears the instant a navigation starts and completes when the
 * new route renders — so slow (1–2s) server-rendered pages give immediate
 * feedback instead of feeling frozen.
 *
 * Start is detected two ways: a capture-phase click listener catches every
 * internal `<a>`/`<Link>` click, and `startNavProgress()` is dispatched by the
 * programmatic navigations (search submit, chain selector) which aren't anchors.
 * Completion fires when the pathname or query string changes; a safety timeout
 * backstops the rare case where a started navigation resolves to no change.
 */
const NAV_START_EVENT = "ardor:nav-start";
const SAFETY_MS = 10_000;
const FADE_MS = 250;

/** Signal a programmatic navigation (router.push) so the bar starts. */
export function startNavProgress() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(NAV_START_EVENT));
  }
}

export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  const [width, setWidth] = useState(0); // 0–100 (%)
  const [visible, setVisible] = useState(false);

  const running = useRef(false);
  const trickle = useRef<ReturnType<typeof setInterval> | null>(null);
  const fade = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);

  // start/done only touch stable setters and refs, so they're stable too.
  const done = useCallback(() => {
    if (!running.current) return;
    running.current = false;
    if (trickle.current) clearInterval(trickle.current);
    if (safety.current) clearTimeout(safety.current);
    setWidth(100);
    fade.current = setTimeout(() => {
      setVisible(false);
      setWidth(0);
    }, FADE_MS);
  }, []);

  const start = useCallback(() => {
    if (running.current) return;
    running.current = true;
    if (fade.current) clearTimeout(fade.current);
    if (safety.current) clearTimeout(safety.current);
    setVisible(true);
    setWidth(8);
    // Ease toward 90% so the bar always feels alive without ever completing
    // on its own.
    trickle.current = setInterval(() => {
      setWidth((w) => (w >= 90 ? w : w + (90 - w) * 0.12));
    }, 350);
    safety.current = setTimeout(() => done(), SAFETY_MS);
  }, [done]);

  // Complete on route commit (pathname or query changed). Runs on mount too,
  // but running.current is false then, so done() is a no-op.
  useEffect(() => {
    done();
  }, [pathname, search, done]);

  // Wire up start triggers once.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const anchor = (e.target as Element | null)?.closest?.("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href) return;
      const target = anchor.getAttribute("target");
      if ((target && target !== "_self") || anchor.hasAttribute("download")) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return; // external
      // Same page (e.g. hash-only) → no navigation to track.
      if (url.pathname === window.location.pathname && url.search === window.location.search) {
        return;
      }
      start();
    }

    function onStartEvent() {
      start();
    }

    document.addEventListener("click", onClick, { capture: true });
    window.addEventListener(NAV_START_EVENT, onStartEvent);
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener(NAV_START_EVENT, onStartEvent);
      if (trickle.current) clearInterval(trickle.current);
      if (fade.current) clearTimeout(fade.current);
      if (safety.current) clearTimeout(safety.current);
    };
  }, [start]);

  if (!visible) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px]"
    >
      <div
        className="h-full bg-brand-accent-hi transition-[width,opacity] ease-out"
        style={{
          width: `${width}%`,
          opacity: width >= 100 ? 0 : 1,
          transitionDuration: `${width >= 100 ? FADE_MS : 250}ms`,
          boxShadow:
            "0 0 8px var(--brand-accent-hi), 0 0 4px var(--brand-accent-hi)",
        }}
      />
    </div>
  );
}
