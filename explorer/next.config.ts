import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Replace Next's default unbounded on-disk cache with a bounded in-memory
  // handler. The default flushes every ISR page + fetch() response to
  // `.next/cache` with no eviction; on an explorer (unbounded distinct URLs)
  // that filled the disk and took the box down (2026-07-12). See
  // cache-handler.js. `process.cwd()` is the project root at both build and
  // runtime (pm2 starts next with --cwd ~/explorer).
  cacheHandler: path.join(process.cwd(), "cache-handler.js"),
  // We manage memory ourselves in the handler; disable Next's extra in-memory
  // layer so there's a single, bounded cache.
  cacheMaxMemorySize: 0,
};

export default nextConfig;
