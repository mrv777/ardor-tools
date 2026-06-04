"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Block, Transaction } from "@/lib/ardor/types";

/**
 * Realtime chain-tip state shared across the dashboard's live panels. A single
 * <LiveTipProvider> owns one poll loop against /api/live/tip and fans the result
 * out to <LiveBlocks>, <LiveTransactions>, and <LiveStatTiles> via context — so
 * the whole live region costs exactly one request per interval, not one per
 * panel. The loop pauses while the tab is hidden (and refreshes the instant it
 * becomes visible) and backs off exponentially when the node is unreachable.
 */
export type Tip = {
  serverTime: number;
  height: number | null;
  state: string | null;
  avgSec: number | null;
  txIn100: number | null;
  activeForgers: number | null;
  blocks: Block[];
  latestTransactions: Transaction[];
  /** false after a failed poll — panels show an "offline" dot but keep last data. */
  live: boolean;
};

const POLL_MS = 8000;
const MAX_BACKOFF_MS = 60_000;

const TipContext = createContext<Tip | null>(null);

export function useTip(): Tip {
  const tip = useContext(TipContext);
  if (!tip) throw new Error("useTip must be used inside <LiveTipProvider>");
  return tip;
}

export function LiveTipProvider({
  initial,
  children,
}: {
  initial: Tip;
  children: ReactNode;
}) {
  const [tip, setTip] = useState<Tip>(initial);
  const ctrlRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    let running = false;
    let delay = POLL_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = (ms: number) => {
      timer = setTimeout(run, ms);
    };

    async function run() {
      if (cancelled || running) return;
      // Don't poll a hidden tab; visibilitychange re-arms on return.
      if (document.hidden) {
        schedule(POLL_MS);
        return;
      }
      running = true;
      const ctrl = new AbortController();
      ctrlRef.current = ctrl;
      try {
        const res = await fetch("/api/live/tip", { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const json = (await res.json()) as Partial<Tip>;
        if (cancelled) return;
        setTip((prev) => ({
          ...prev,
          ...json,
          // never blank a panel on a partial/empty response — keep last good
          blocks: json.blocks?.length ? json.blocks : prev.blocks,
          latestTransactions: json.latestTransactions ?? prev.latestTransactions,
          live: true,
        }));
        delay = POLL_MS;
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === "AbortError")) return;
        setTip((prev) => ({ ...prev, live: false }));
        delay = Math.min(delay * 2, MAX_BACKOFF_MS);
      } finally {
        running = false;
        if (!cancelled) schedule(delay);
      }
    }

    function onVisible() {
      if (!document.hidden && !cancelled && !running) {
        clearTimeout(timer);
        delay = POLL_MS;
        run();
      }
    }

    schedule(POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      ctrlRef.current?.abort();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return <TipContext.Provider value={tip}>{children}</TipContext.Provider>;
}

/**
 * Returns the key of the top-most item that has just appeared since the last
 * update (or null), so a live list can one-shot its enter animation on only the
 * genuinely-new row. Items present on first mount are seeded as already-seen
 * (no animation on initial paint). `keyOf` must be referentially stable —
 * define it at module scope.
 */
export function useArrival<T, K extends string | number>(
  items: T[],
  keyOf: (item: T) => K,
): K | null {
  const seen = useRef<Set<K> | null>(null);
  const [arrived, setArrived] = useState<K | null>(null);

  useEffect(() => {
    // first run seeds the set without animating anything
    const firstRun = seen.current === null;
    if (seen.current === null) seen.current = new Set<K>();
    const set = seen.current;

    let top: K | null = null;
    for (const item of items) {
      const k = keyOf(item);
      if (!set.has(k)) {
        set.add(k);
        if (top === null) top = k;
      }
    }
    // bound memory on long-lived sessions
    if (set.size > 256) seen.current = new Set<K>(items.map(keyOf));
    if (!firstRun && top !== null) setArrived(top);
  }, [items, keyOf]);

  return arrived;
}
