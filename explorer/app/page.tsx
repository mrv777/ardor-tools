import { AxisChart, Panel } from "@/components/ardor";
import { PriceHero } from "@/components/dashboard/price-hero";
import { LiveBlocks } from "@/components/dashboard/live-blocks";
import { LiveTransactions } from "@/components/dashboard/live-transactions";
import { LiveStatTiles } from "@/components/dashboard/live-stat-tiles";
import { LiveTipProvider, type Tip } from "@/components/dashboard/live-tip";
import { getDailySeries } from "@/lib/ardor/indexer-db";
import {
  getBlockchainStatus,
  getBlocks,
  getCachedConstants,
  getLatestTransactions,
  getNextBlockGenerators,
} from "@/lib/ardor/node";
import { getMarketSummary, getPriceSeries } from "@/lib/ardor/markets";
import { requestNow, shortDate } from "@/lib/ardor/format";
import type { Block } from "@/lib/ardor/types";

// ISR: the SSR shell refreshes every 10s; LiveBlocks polls for sub-10s tip.
export const revalidate = 10;

function settled<T>(r: PromiseSettledResult<T>, fallback: T): T {
  return r.status === "fulfilled" ? r.value : fallback;
}

function avgBlockSeconds(blocks: Block[]): number | null {
  if (blocks.length < 2) return null;
  const newest = blocks[0].timestamp;
  const oldest = blocks[blocks.length - 1].timestamp;
  return Math.round((newest - oldest) / (blocks.length - 1));
}

export default async function Home() {
  const [
    statusR,
    blocks100R,
    latestTxR,
    summaryR,
    seriesR,
    gensR,
    constantsR,
    dailyR,
  ] = await Promise.allSettled([
    getBlockchainStatus(),
    getBlocks({ firstIndex: 0, lastIndex: 99 }),
    getLatestTransactions(10, 60),
    getMarketSummary("usd"),
    getPriceSeries(7, "usd"),
    getNextBlockGenerators(),
    getCachedConstants(),
    getDailySeries(14),
  ]);

  const status = statusR.status === "fulfilled" ? statusR.value : null;
  const blocks100 = settled(blocks100R, [] as Block[]);
  const latestTx = settled(latestTxR, []);
  const summary = summaryR.status === "fulfilled" ? summaryR.value : null;
  const series = settled(seriesR, [] as number[]);
  const gens = gensR.status === "fulfilled" ? gensR.value : null;
  const constants = constantsR.status === "fulfilled" ? constantsR.value : undefined;
  const daily = dailyR.status === "fulfilled" ? dailyR.value : [];
  const txSeries = daily.map((d) => d.tx);
  const acctSeries = daily.map((d) => d.activeAccounts);
  const hasAnalytics = daily.length > 0 && (txSeries.some((n) => n > 0) || acctSeries.some((n) => n > 0));
  const dayLabels: [string, string] | undefined =
    daily.length > 0 ? [shortDate(daily[0].day), shortDate(daily[daily.length - 1].day)] : undefined;

  const nowMs = requestNow();
  const avgSec = avgBlockSeconds(blocks100);
  const txIn100 = blocks100.reduce((s, b) => s + (b.numberOfTransactions ?? 0), 0);

  // Seed for the shared realtime poll (LiveTipProvider). First paint matches SSR;
  // the provider then refreshes blocks/transactions/stat-tiles from /api/live/tip.
  const initialTip: Tip = {
    serverTime: nowMs,
    height: status?.numberOfBlocks ?? null,
    state: status?.blockchainState ?? null,
    avgSec,
    txIn100: blocks100.length ? txIn100 : null,
    activeForgers: gens?.activeCount ?? null,
    blocks: blocks100.slice(0, 12),
    latestTransactions: latestTx,
    live: true,
  };

  return (
    <LiveTipProvider initial={initialTip}>
    <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-4 py-6 sm:px-6">
      {/* hero + stats */}
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-[1.55fr_1fr]">
        {summary ? (
          <PriceHero summary={summary} initialSeries={series} defaultDays={7} />
        ) : (
          <Panel padded className="flex items-center justify-center">
            <span className="py-16 text-sm text-text-low">
              ARDR market data is temporarily unavailable.
            </span>
          </Panel>
        )}

        <LiveStatTiles />
      </div>

      {/* analytics (Option-B indexer) */}
      {hasAnalytics && (
        <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
          <Panel title="Daily Transactions" icon="▦" padded actionHref="/charts">
            <div className="pt-2">
              <AxisChart
                data={txSeries}
                type="bar"
                h={120}
                xLabels={dayLabels}
              />
              <div className="mt-2 text-[12px] text-text-low">Last {txSeries.length} days</div>
            </div>
          </Panel>
          <Panel title="Active Accounts" icon="◈" padded actionHref="/charts">
            <div className="pt-2">
              <AxisChart
                data={acctSeries}
                type="area"
                color="var(--brand-accent-hi)"
                h={120}
                xLabels={dayLabels}
              />
              <div className="mt-2 text-[12px] text-text-low">
                Distinct accounts/day · last {acctSeries.length} days
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* tables */}
      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-2">
        <LiveBlocks />
        <LiveTransactions constants={constants} />
      </div>
    </div>
    </LiveTipProvider>
  );
}
