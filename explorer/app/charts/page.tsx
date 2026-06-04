import { AxisChart, ChainTag, HashLink, Panel } from "@/components/ardor";
import { PageContainer, PageTitle } from "@/components/layout/page-container";
import { getDailySeries } from "@/lib/ardor/indexer-db";
import { getBlocks } from "@/lib/ardor/node";
import { chainById } from "@/lib/ardor/chains";
import { fmt, shortDate } from "@/lib/ardor/format";
import { isChildChainBlock } from "@/lib/ardor/tx-types";
import type { Block } from "@/lib/ardor/types";

export const metadata = { title: "Network Analytics" };
export const revalidate = 60;

// Window for the block-derived distributions (~1 block/min, so ~100 min).
const BLOCK_WINDOW = 100;
const TOP_FORGERS = 12;

/** Transaction counts per chain across the window. Each ChildChainBlock wrapper
 * carries its child chain + bundled hashes; other parent transactions are ARDR. */
function txPerChain(blocks: Block[]): { chain: number; count: number }[] {
  const counts = new Map<number, number>();
  for (const b of blocks) {
    for (const tx of b.transactions ?? []) {
      if (isChildChainBlock(tx)) {
        const chain = (tx.attachment?.chain as number | undefined) ?? tx.chain;
        const hashes = tx.attachment?.childTransactionFullHashes;
        const n = Array.isArray(hashes) ? hashes.length : 0;
        counts.set(chain, (counts.get(chain) ?? 0) + n);
      } else {
        counts.set(tx.chain, (counts.get(tx.chain) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .map(([chain, count]) => ({ chain, count }))
    .sort((a, b) => b.count - a.count);
}

/** Blocks forged per account across the window (newest first), descending. */
function forgerDist(blocks: Block[]): { rs: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const b of blocks) {
    if (!b.generatorRS) continue;
    counts.set(b.generatorRS, (counts.get(b.generatorRS) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([rs, count]) => ({ rs, count }))
    .sort((a, b) => b.count - a.count);
}

/** Labeled horizontal bar (value relative to `max`). */
function BarRow({
  label,
  count,
  total,
  max,
  color,
}: {
  label: React.ReactNode;
  count: number;
  total: number;
  max: number;
  color: string;
}) {
  const widthPct = max > 0 ? (count / max) * 100 : 0;
  const sharePct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div className="flex items-center gap-3 px-3.5 py-2">
      <div className="w-[136px] shrink-0 truncate text-[13px] text-text-mid">{label}</div>
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-raised">
        <div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${Math.max(widthPct, 1.5)}%`, background: color }}
        />
      </div>
      <div className="w-[112px] shrink-0 text-right font-mono text-[12.5px] tabular-nums text-text-hi">
        {fmt(count)}
        <span className="ml-1.5 text-text-low">{sharePct.toFixed(1)}%</span>
      </div>
    </div>
  );
}

export default async function ChartsPage() {
  const [blocksR, dailyR] = await Promise.allSettled([
    getBlocks({ firstIndex: 0, lastIndex: BLOCK_WINDOW - 1, includeTransactions: true }),
    getDailySeries(30),
  ]);

  const blocks = blocksR.status === "fulfilled" ? blocksR.value : [];
  const daily = dailyR.status === "fulfilled" ? dailyR.value : [];

  const perChain = txPerChain(blocks);
  const chainTotal = perChain.reduce((s, c) => s + c.count, 0);
  const chainMax = perChain[0]?.count ?? 0;

  const forgers = forgerDist(blocks);
  const forgerTotal = forgers.reduce((s, f) => s + f.count, 0);
  const forgerMax = forgers[0]?.count ?? 0;
  const topForgers = forgers.slice(0, TOP_FORGERS);
  const otherForgerBlocks = forgers.slice(TOP_FORGERS).reduce((s, f) => s + f.count, 0);

  const txSeries = daily.map((d) => d.tx);
  const acctSeries = daily.map((d) => d.activeAccounts);
  const hasAnalytics = daily.length > 0 && (txSeries.some((n) => n > 0) || acctSeries.some((n) => n > 0));
  const dayLabels: [string, string] | undefined =
    daily.length > 0 ? [shortDate(daily[0].day), shortDate(daily[daily.length - 1].day)] : undefined;

  const sampleNote = `over the last ${blocks.length} blocks`;

  return (
    <PageContainer>
      <PageTitle eyebrow="Explorer" title="Network Analytics" />

      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
        <Panel title="Transactions per Chain" icon="⇄">
          {chainTotal === 0 ? (
            <div className="px-3.5 py-10 text-center text-sm text-text-low">
              No transactions in the sampled window.
            </div>
          ) : (
            <div className="flex flex-col py-1">
              {perChain.map(({ chain, count }) => (
                <BarRow
                  key={chain}
                  label={<ChainTag chain={chain} />}
                  count={count}
                  total={chainTotal}
                  max={chainMax}
                  color={chainById(chain)?.color ?? "var(--brand-accent)"}
                />
              ))}
              <div className="px-3.5 pb-1 pt-2 text-[12px] text-text-low">
                {fmt(chainTotal)} transactions {sampleNote}
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Forger Distribution" icon="◆">
          {forgerTotal === 0 ? (
            <div className="px-3.5 py-10 text-center text-sm text-text-low">
              No blocks in the sampled window.
            </div>
          ) : (
            <div className="flex flex-col py-1">
              {topForgers.map(({ rs, count }) => (
                <BarRow
                  key={rs}
                  label={
                    <HashLink value={rs} href={`/account/${rs}`} head={9} tail={4} />
                  }
                  count={count}
                  total={forgerTotal}
                  max={forgerMax}
                  color="var(--brand-accent-hi)"
                />
              ))}
              {otherForgerBlocks > 0 && (
                <BarRow
                  label={<span className="text-text-low">{forgers.length - TOP_FORGERS} others</span>}
                  count={otherForgerBlocks}
                  total={forgerTotal}
                  max={forgerMax}
                  color="var(--line-strong)"
                />
              )}
              <div className="px-3.5 pb-1 pt-2 text-[12px] text-text-low">
                {fmt(forgers.length)} distinct forgers {sampleNote}
              </div>
            </div>
          )}
        </Panel>
      </div>

      {hasAnalytics && (
        <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
          <Panel title="Daily Transactions" icon="▦" padded>
            <div className="pt-2">
              <AxisChart data={txSeries} type="bar" h={150} xLabels={dayLabels} />
              <div className="mt-2 text-[12px] text-text-low">Last {txSeries.length} days</div>
            </div>
          </Panel>
          <Panel title="Active Accounts" icon="◈" padded>
            <div className="pt-2">
              <AxisChart
                data={acctSeries}
                type="area"
                color="var(--brand-accent-hi)"
                h={150}
                xLabels={dayLabels}
              />
              <div className="mt-2 text-[12px] text-text-low">
                Distinct accounts/day · last {acctSeries.length} days
              </div>
            </div>
          </Panel>
        </div>
      )}
    </PageContainer>
  );
}
