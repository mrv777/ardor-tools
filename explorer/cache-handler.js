/* eslint-disable */
/**
 * Custom Next.js cache handler — bounded, in-memory only.
 *
 * WHY THIS EXISTS
 * ---------------
 * Next's default cache handler keeps a small in-memory LRU *in front of* an
 * unbounded, write-through **on-disk** cache (`.next/cache`). Every ISR page
 * render (APP_PAGE) and every server `fetch(..., { next: { revalidate }})`
 * (FETCH) is flushed to disk and never evicted — staleness only controls
 * revalidation, not deletion.
 *
 * A blockchain explorer has effectively unbounded distinct URLs (every block
 * height, every tx hash, every account/asset). Crawlers walking those pages
 * created millions of cache files and grew `.next/cache` to ~40 GB, which
 * filled the root filesystem and took the whole box down (outage 2026-07-12).
 *
 * This handler keeps the SAME in-memory LRU behaviour the default uses, but
 * with NO disk flush and a hard size/entry cap. So the cache can never grow the
 * disk again. Both backends (the Ardor node and the markets API) are on
 * localhost, so a cold miss (an evicted entry) is cheap to regenerate — we only
 * need the cache to absorb hot paths and bursts, not to permanently retain
 * every historical block a crawler touched once.
 *
 * Next itself computes staleness from the entry's `lastModified` + each route's
 * `revalidate` window, so this handler only has to store entries and evict by
 * LRU. See the default handler it replaces:
 *   node_modules/next/dist/server/lib/incremental-cache/file-system-cache.js
 *
 * Interface (Next 16 singular `cacheHandler`):
 *   get(key, ctx)            -> { lastModified, value } | null
 *   set(key, data, ctx)      -> void   (data === null means "do not cache")
 *   revalidateTag(tags)      -> void
 *   resetRequestCache()      -> void
 *
 * Caps are overridable via env for ops tuning without a code change.
 */

const MAX_BYTES = Number(process.env.NEXT_CACHE_MAX_BYTES) || 150 * 1024 * 1024; // 150 MB
const MAX_ENTRIES = Number(process.env.NEXT_CACHE_MAX_ENTRIES) || 5000;

// Module-level so the cap is global across every handler instance Next creates
// in this process (mirrors the default's `static memoryCache`).
/** @type {Map<string, { value: any, lastModified: number, tags: string[], size: number }>} */
const store = new Map();
let totalBytes = 0;

/** Cheap byte estimate per cache-entry kind (no full serialization). */
function sizeOf(value) {
  if (!value || typeof value !== "object") return 512;
  switch (value.kind) {
    case "FETCH":
      return (value.data && typeof value.data.body === "string" ? value.data.body.length : 0) + 512;
    case "APP_PAGE": {
      let n = typeof value.html === "string" ? value.html.length : 0;
      if (value.rscData && value.rscData.byteLength) n += value.rscData.byteLength;
      if (value.segmentData && typeof value.segmentData.values === "function") {
        for (const buf of value.segmentData.values()) n += (buf && buf.byteLength) || 0;
      }
      return n + 512;
    }
    case "PAGES":
      return (typeof value.html === "string" ? value.html.length : 0) + 512;
    case "APP_ROUTE":
      return (value.body && value.body.byteLength) || 512;
    case "IMAGE":
      return (value.buffer && value.buffer.byteLength) || 512;
    default:
      return 1024;
  }
}

/** Evict least-recently-used entries until back under both caps. */
function evict() {
  while ((totalBytes > MAX_BYTES || store.size > MAX_ENTRIES) && store.size > 0) {
    // Map iterates in insertion order; get() re-inserts on hit, so the first
    // key is the least-recently-used entry.
    const oldestKey = store.keys().next().value;
    const old = store.get(oldestKey);
    store.delete(oldestKey);
    if (old) totalBytes -= old.size;
  }
}

module.exports = class BoundedMemoryCacheHandler {
  constructor(_ctx) {
    // No per-instance state — the store is module-level and shared.
  }

  async get(key, _ctx) {
    const entry = store.get(key);
    if (!entry) return null;
    // Refresh recency: delete + re-insert moves it to the MRU end.
    store.delete(key);
    store.set(key, entry);
    return { lastModified: entry.lastModified, value: entry.value };
  }

  async set(key, data, ctx) {
    const existing = store.get(key);
    if (existing) {
      totalBytes -= existing.size;
      store.delete(key);
    }
    // A null payload is Next's signal not to cache (or to drop) this key.
    if (!data) return;

    const size = sizeOf(data);
    const tags =
      (data && Array.isArray(data.tags) && data.tags) ||
      (ctx && Array.isArray(ctx.tags) && ctx.tags) ||
      [];
    store.set(key, { value: data, lastModified: Date.now(), tags, size });
    totalBytes += size;
    evict();
  }

  async revalidateTag(tags) {
    const list = Array.isArray(tags) ? tags : [tags];
    if (list.length === 0) return;
    const wanted = new Set(list);
    for (const [key, entry] of store) {
      if (entry.tags.some((t) => wanted.has(t))) {
        totalBytes -= entry.size;
        store.delete(key);
      }
    }
  }

  resetRequestCache() {
    // No-op: our cache is intentionally shared across requests in the process.
  }
};
