import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://ardor.tools";

/**
 * Static section routes only. Detail pages (blocks, transactions, accounts,
 * assets) are effectively unbounded and best discovered via in-page links, so
 * they're intentionally excluded.
 */
const ROUTES = [
  "/",
  "/blocks",
  "/transactions",
  "/assets",
  "/network",
  "/markets",
  "/marketplace",
  "/polls",
  "/cloud",
  "/top-accounts",
  "/charts",
  "/client",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path === "/" ? "hourly" : "daily",
    priority: path === "/" ? 1 : 0.7,
  }));
}
