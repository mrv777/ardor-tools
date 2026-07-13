/**
 * Centralized server-side configuration for the Ardor data layer.
 *
 * Base URLs come from the environment so dev can point at the
 * public ardor.tools proxies while prod fetches the node / markets API over
 * localhost. These are read on the server only — never shipped to the browser.
 */

function required(name: string, fallback: string): string {
  const v = process.env[name];
  if (v && v.length > 0) return v.replace(/\/+$/, "");
  return fallback;
}

/** Base under which the node's NXT API lives; client appends `/nxt?...`. */
export const ARDOR_NODE_URL = required("ARDOR_NODE_URL", "https://ardor.tools/ardor");

/** ardorApi markets base (ends at /api); client appends `/markets/...`. */
export const ARDOR_API_URL = required("ARDOR_API_URL", "https://ardor.tools/api");

/**
 * Atomic JSON snapshot written by the in-process Ardor rich-list add-on.
 * Empty outside production: callers fail closed instead of showing the old,
 * incomplete activity-discovery index as though it were canonical.
 */
export const ARDOR_RICH_LIST_SNAPSHOT = process.env.ARDOR_RICH_LIST_SNAPSHOT || "";

/**
 * The node caps any list request at 100 records (`nxt.maxAPIRecords`).
 * Build all pagination around this ceiling.
 */
export const MAX_API_RECORDS = 100;

/**
 * Revalidation windows (seconds) for server-side `fetch`. Immutable historical
 * data is cached long; chain-tip data is short-lived. Realtime UI polls an
 * internal route handler rather than relying on these.
 */
export const REVALIDATE = {
  /** Confirmed blocks / transactions never change once buried. */
  immutable: 60 * 60 * 24,
  /**
   * Recent blocks / transactions that are still within the node's reorg range.
   * A reorg can orphan a block (and its txs) that previously looked confirmed,
   * so detail pages must not cache these as immutable — this bounds the stale
   * window so any reorg self-heals quickly.
   */
  recent: 60,
  /** Account / asset state — changes, but tolerates a short stale window. */
  short: 30,
  /** Chain tip (status, latest blocks/txs). */
  tip: 5,
  /** Network constants (chains, decimals, feature flags) — rarely change. */
  constants: 60 * 60 * 12,
} as const;
