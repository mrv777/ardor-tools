import { NextResponse } from "next/server";
import {
  getBlockchainStatus,
  getBlocks,
  getNextBlockGenerators,
} from "@/lib/ardor/node";
import type { Block } from "@/lib/ardor/types";

/**
 * Consolidated chain-tip poll for the dashboard's realtime region (blocks,
 * latest transactions, and the stat tiles). One endpoint so an open tab makes a
 * single request every few seconds instead of one per live panel. Always fresh
 * (revalidate: 0). The blocks-panel slice is fetched without transactions (the
 * header fields are all BlockRow needs), so the payload stays compact.
 */
export const dynamic = "force-dynamic";

/** Average seconds between blocks across the supplied (newest-first) window. */
function avgBlockSeconds(blocks: Block[]): number | null {
  if (blocks.length < 2) return null;
  return Math.round(
    (blocks[0].timestamp - blocks[blocks.length - 1].timestamp) / (blocks.length - 1),
  );
}

export async function GET() {
  try {
    const [status, blocks100, recent, gens] = await Promise.all([
      getBlockchainStatus({ revalidate: 0 }),
      // light: no transactions — drives the blocks panel + avg-time + tx-in-100
      getBlocks({ firstIndex: 0, lastIndex: 99 }, { revalidate: 0 }),
      // with transactions — flattened into the latest-transactions feed. Scan a
      // wide window (60 blocks) so the 10-row panel still fills during quiet
      // stretches; empty-block headers are tiny, so payload stays small.
      getBlocks(
        { firstIndex: 0, lastIndex: 59, includeTransactions: true },
        { revalidate: 0 },
      ).catch(() => [] as Block[]),
      getNextBlockGenerators({}, { revalidate: 0 }).catch(() => null),
    ]);

    const latestTransactions = recent
      .flatMap((b) => b.transactions ?? [])
      .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0))
      .slice(0, 10);

    return NextResponse.json({
      serverTime: Date.now(),
      height: status.numberOfBlocks,
      state: status.blockchainState,
      avgSec: avgBlockSeconds(blocks100),
      txIn100: blocks100.reduce((s, b) => s + (b.numberOfTransactions ?? 0), 0),
      activeForgers: gens?.activeCount ?? null,
      blocks: blocks100.slice(0, 12),
      latestTransactions,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "tip unavailable" },
      { status: 502 },
    );
  }
}
