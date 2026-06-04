"use client";

import { useSyncExternalStore } from "react";

/**
 * One shared 1-second clock for every relative-age label on the page. A single
 * module-level interval drives all subscribers via useSyncExternalStore, so the
 * cost is one timer regardless of how many <TimeAgo> rows are on screen. The
 * interval only runs while something is subscribed, and re-syncs immediately
 * when a backgrounded tab becomes visible again (browsers throttle timers in
 * hidden tabs, so the displayed age can otherwise lag on return).
 */
let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function emit() {
  now = Date.now();
  for (const l of listeners) l();
}

function onVisible() {
  if (!document.hidden) emit();
}

function start() {
  if (timer != null) return;
  timer = setInterval(emit, 1000);
  document.addEventListener("visibilitychange", onVisible);
}

function stop() {
  if (timer != null) {
    clearInterval(timer);
    timer = null;
  }
  document.removeEventListener("visibilitychange", onVisible);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

const getSnapshot = () => now;

/**
 * Current wall-clock ms, ticking every second after mount. Pass the server's
 * render-time `serverNow` so SSR and first client paint agree (no hydration
 * drift); the value updates live thereafter.
 */
export function useNow(serverNow: number): number {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverNow);
}
