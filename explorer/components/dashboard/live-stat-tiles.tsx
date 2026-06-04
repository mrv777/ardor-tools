"use client";

import { StatTile } from "@/components/ardor";
import { useTip } from "./live-tip";
import { chainState, fmt } from "@/lib/ardor/format";

/**
 * The four headline stat tiles, driven by the shared chain-tip so Block Height,
 * Avg Block Time, Transactions-in-100 and Active Forgers update live alongside
 * the blocks/transactions panels (see live-tip). Seeded from SSR via the
 * provider, so first paint matches the server render.
 */
export function LiveStatTiles() {
  const { height, state, avgSec, txIn100, activeForgers } = useTip();

  return (
    <div className="grid grid-cols-2 gap-3.5">
      <StatTile
        label="Block Height"
        value={height != null ? fmt(height) : "—"}
        status={state ? chainState(state) : undefined}
        info="The total number of blocks in the chain. “Synced” means this explorer's node is fully up to date with the network."
      />
      <StatTile
        label="Avg Block Time"
        value={avgSec != null ? `${avgSec}s` : "—"}
        caption="averaged over the last 100 blocks"
        info="The average time between blocks, measured across the 100 most recent blocks. Ardor targets roughly one block per minute."
      />
      <StatTile
        label="Transactions"
        value={txIn100 != null ? fmt(txIn100) : "—"}
        caption="in the last 100 blocks"
        info="Total transactions confirmed across the 100 most recent blocks, summed over all chains."
      />
      <StatTile
        label="Active Forgers"
        value={activeForgers != null ? fmt(activeForgers) : "—"}
        caption="accounts eligible to forge next"
        info="“Forging” is how Ardor produces blocks (its proof-of-stake equivalent of mining). This counts the accounts currently eligible to forge the next block."
      />
    </div>
  );
}
