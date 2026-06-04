"use client";

import { BlockRow, Panel } from "@/components/ardor";
import { useArrival, useTip } from "./live-tip";
import { cn } from "@/lib/utils";
import type { Block } from "@/lib/ardor/types";

const MAX_ROWS = 10;
const blockKey = (b: Block) => b.height;

/**
 * Realtime "Latest Blocks" panel. Reads the shared chain-tip (see live-tip);
 * newly forged blocks animate in at the top with a one-shot highlight. A live
 * dot reflects whether the last poll succeeded. Block ages tick on their own
 * via <TimeAgo>, independent of the poll interval.
 */
export function LiveBlocks() {
  const { blocks, serverTime, live } = useTip();
  const rows = blocks.slice(0, MAX_ROWS);
  const justArrived = useArrival(rows, blockKey);

  return (
    <Panel
      title="Latest Blocks"
      icon="▦"
      actionHref="/blocks"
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
      {rows.map((b, i) => (
        <BlockRow
          key={b.height}
          block={b}
          nowMs={serverTime}
          pending={false}
          // Match the taller TxRow's height side-by-side (xl+) so this panel and
          // Latest Transactions line up; below xl the panels stack, so leave rows natural.
          className={cn(
            "xl:min-h-[72px]",
            i === 0 && b.height === justArrived && "animate-row-enter",
          )}
        />
      ))}
    </Panel>
  );
}
