import "server-only";

import { ARDOR_API_URL, REVALIDATE } from "./config";
import type {
  MarketHistoryPoint,
  MarketSummary,
  MarketTicker,
} from "./types";

/**
 * ardorApi markets client (:3003 → Mongo). The collector polls CoinMarketCap
 * every 10 min and tracks ARDR only, vs 4 quote currencies. Lookup key is the
 * lowercased full coin name + lowercased currency, e.g.
 * `/api/markets/ardor/usd`. Child-chain prices are NOT here.
 *
 * Shapes confirmed live (2026-06-03): the ticker endpoint returns a SINGLE
 * object; history returns a newest-first array (~20-min granularity).
 */

export type QuoteCurrency = "usd" | "btc" | "eur" | "cny";

async function marketsRequest<T>(
  path: string,
  opts: { revalidate?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const res = await fetch(`${ARDOR_API_URL}/markets/${path}`, {
    signal: opts.signal,
    headers: { Accept: "application/json" },
    next: { revalidate: opts.revalidate ?? REVALIDATE.short },
  });
  if (!res.ok) {
    throw new Error(`Markets HTTP ${res.status} for markets/${path}`);
  }
  return (await res.json()) as T;
}

/**
 * Latest ticker for ARDR in the given quote currency. The endpoint returns a
 * one-element array (newest row), so we unwrap it.
 */
export async function getMarketTicker(
  currency: QuoteCurrency = "usd",
  token = "ardor",
): Promise<MarketTicker> {
  const rows = await marketsRequest<MarketTicker[]>(`${token}/${currency}`, {
    revalidate: REVALIDATE.short,
  });
  const ticker = Array.isArray(rows) ? rows[0] : (rows as MarketTicker);
  if (!ticker) throw new Error(`No ticker for ${token}/${currency}`);
  return ticker;
}

/** Price history for ARDR over the last `days` days (newest-first array). */
export function getMarketHistory(
  days: number,
  currency: QuoteCurrency = "usd",
  token = "ardor",
) {
  return marketsRequest<MarketHistoryPoint[]>(
    `${token}/${currency}/history/${days}`,
    { revalidate: REVALIDATE.short },
  );
}

/**
 * Price series (oldest→newest) ready for the area chart, downsampled to at most
 * `maxPoints` so a 1Y range doesn't ship thousands of points.
 */
export async function getPriceSeries(
  days: number,
  currency: QuoteCurrency = "usd",
  maxPoints = 120,
): Promise<number[]> {
  const history = await getMarketHistory(days, currency);
  const asc = [...history].reverse(); // API is newest-first
  const prices = asc.map((p) => p.price).filter((n) => Number.isFinite(n));
  if (prices.length <= maxPoints) return prices;
  // sample maxPoints-1 evenly spaced points across [0, last], then append the true
  // latest price — exactly maxPoints long, no clustered pair at the tail.
  const out: number[] = [];
  const last = prices.length - 1;
  for (let i = 0; i < maxPoints - 1; i++) {
    out.push(prices[Math.floor((i * last) / (maxPoints - 1))]);
  }
  out.push(prices[last]);
  return out;
}

/**
 * Spot summary for the price hero: current ticker plus a 24h change derived
 * from the history series (the collector exposes no percent-change field).
 */
export async function getMarketSummary(
  currency: QuoteCurrency = "usd",
): Promise<MarketSummary> {
  const [ticker, history] = await Promise.all([
    getMarketTicker(currency),
    getMarketHistory(2, currency).catch(() => [] as MarketHistoryPoint[]),
  ]);

  // history is newest-first; find the point closest to ~24h before the latest
  let change24h: number | null = null;
  if (history.length > 1) {
    const latestMs = new Date(history[0].date).getTime();
    const target = latestMs - 24 * 60 * 60 * 1000;
    let prev = history[history.length - 1];
    for (const p of history) {
      if (new Date(p.date).getTime() <= target) {
        prev = p;
        break;
      }
    }
    if (prev?.price) {
      change24h = ((ticker.price - prev.price) / prev.price) * 100;
    }
  }

  return {
    price: ticker.price,
    marketCap: ticker.market_cap,
    dayVolume: ticker.day_volume,
    supply: ticker.supply,
    currency,
    change24h,
    date: ticker.date,
  };
}
