"use client";

import { Panel, TxRow } from "@/components/ardor";
import { useArrival, useTip } from "./live-tip";
import { cn } from "@/lib/utils";
import type { Constants, Transaction } from "@/lib/ardor/types";

const MAX_ROWS = 10;
const txKey = (t: Transaction) => t.fullHash;

/**
 * Realtime "Latest Transactions" panel. Reads the shared chain-tip (see
 * live-tip); new transactions animate in at the top. Ages tick via <TimeAgo>.
 * `constants` supplies authoritative type labels (passed from the server page).
 */
export function LiveTransactions({ constants }: { constants?: Constants }) {
  const { latestTransactions, serverTime, live } = useTip();
  const rows = latestTransactions.slice(0, MAX_ROWS);
  const justArrived = useArrival(rows, txKey);

  return (
    <Panel
      title="Latest Transactions"
      icon="⇄"
      actionHref="/transactions"
      action={
        <span className="flex items-center gap-2 text-[12.5px] font-semibold text-brand-accent">
          <span
            className={`size-1.5 rounded-full ${live ? "bg-ok" : "bg-text-low"}`}
            style={live ? { boxShadow: "0 0 6px var(--ok)" } : undefined}
          />
          View all
        </span>
      }
    >
      {rows.length === 0 ? (
        <div className="px-3.5 py-8 text-center text-sm text-text-low">
          No recent transactions
        </div>
      ) : (
        rows.map((tx) => (
          <TxRow
            key={tx.fullHash}
            tx={tx}
            nowMs={serverTime}
            constants={constants}
            // Shared row height with BlockRow side-by-side (xl+) so both panels
            // line up; sm:items-center (in TxRow) keeps content vertically centered.
            className={cn(
              "xl:min-h-[72px]",
              tx.fullHash === justArrived && "animate-row-enter",
            )}
          />
        ))
      )}
    </Panel>
  );
}
