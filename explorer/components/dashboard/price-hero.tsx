"use client";

import { useState } from "react";
import { AxisChart, Mono } from "@/components/ardor";
import type { MarketSummary } from "@/lib/ardor/types";

const RANGES: { label: string; days: number }[] = [
  { label: "24H", days: 1 },
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "1Y", days: 365 },
];

const SYMBOL: Record<string, string> = { usd: "$", eur: "€", cny: "¥", btc: "₿" };

function fmtPrice(n: number, currency: string) {
  const sym = SYMBOL[currency] ?? "";
  if (currency === "btc") return `${sym}${n.toFixed(8)}`;
  return `${sym}${n.toLocaleString("en-US", { minimumFractionDigits: 5, maximumFractionDigits: 5 })}`;
}

/** Shorter price for axis ticks: ~3 significant figures under $1, 2 decimals above. */
function fmtPriceTick(n: number, currency: string) {
  const sym = SYMBOL[currency] ?? "";
  if (currency === "btc") return `${sym}${n.toFixed(8)}`;
  if (n >= 1) return `${sym}${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  return `${sym}${n.toLocaleString("en-US", { maximumSignificantDigits: 3 })}`;
}

/**
 * Gradient ARDR price hero (Editorial centerpiece). Price/market-cap are the
 * spot summary; the range control swaps the area chart by fetching the price
 * series from the internal /api/markets/history route. Degrades to the initial
 * 7-day series if a fetch fails.
 */
export function PriceHero({
  summary,
  initialSeries,
  defaultDays = 7,
}: {
  summary: MarketSummary;
  initialSeries: number[];
  defaultDays?: number;
}) {
  const [days, setDays] = useState(defaultDays);
  const [series, setSeries] = useState(initialSeries);
  const [loading, setLoading] = useState(false);

  async function pickRange(d: number) {
    if (d === days) return;
    setDays(d);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/markets/history?days=${d}&currency=${summary.currency}`,
      );
      const json = await res.json();
      if (Array.isArray(json.series) && json.series.length) setSeries(json.series);
    } catch {
      /* keep current series */
    } finally {
      setLoading(false);
    }
  }

  const change = summary.change24h;
  const up = (change ?? 0) >= 0;

  return (
    <div
      className="relative overflow-hidden rounded-[20px] px-[26px] pb-2 pt-6 text-white"
      style={{
        background:
          "radial-gradient(120% 140% at 0% 0%, var(--brand) 0%, var(--brand-navy) 55%, #021f33 100%)",
        border: "1px solid rgba(124,196,255,.18)",
      }}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.06em] text-white/60">
            ARDR · Ardor
          </div>
          <Mono className="mt-2 block text-[40px] font-semibold tracking-[-0.02em]">
            {fmtPrice(summary.price, summary.currency)}
          </Mono>
          <div className="mt-2 flex flex-wrap gap-2.5 text-[13px]">
            {change != null && (
              <span className="font-semibold" style={{ color: up ? "var(--ok)" : "var(--bad)" }}>
                {up ? "+" : ""}
                {change.toFixed(2)}%
              </span>
            )}
            <span className="text-white/55">
              24h ·{" "}
              {(summary.marketCap / 1_000_000).toLocaleString("en-US", {
                maximumFractionDigits: 1,
              })}
              M market cap
            </span>
          </div>
        </div>
        <div className="flex gap-0.5 rounded-[9px] bg-black/25 p-[3px]">
          {RANGES.map((r) => (
            <button
              key={r.label}
              type="button"
              onClick={() => pickRange(r.days)}
              className={`cursor-pointer rounded-[7px] px-[11px] py-[5px] text-[11.5px] font-semibold transition-colors ${
                r.days === days ? "bg-white/15 text-white" : "text-white/55 hover:text-white/80"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
        <AxisChart
          data={series}
          type="area"
          baseline="fit"
          color="#9ed1ff"
          h={150}
          format={(n) => fmtPriceTick(n, summary.currency)}
          gutter={summary.currency === "btc" ? 70 : 54}
          tickColor="rgba(255,255,255,0.5)"
          gridColor="rgba(255,255,255,0.12)"
          className="mt-3"
        />
      </div>
    </div>
  );
}
