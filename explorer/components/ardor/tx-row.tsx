import { ChainTag } from "./chain-tag";
import { CopyButton } from "./copy-button";
import { HashLink } from "./hash-link";
import { Identicon } from "./identicon";
import { Mono } from "./mono";
import { StatusChip } from "./status-chip";
import { TimeAgo } from "./time-ago";
import { cn } from "@/lib/utils";
import type { Constants, Transaction } from "@/lib/ardor/types";
import { chainDecimals, formatAmount } from "@/lib/ardor";
import { isChildChainBlock, txLabel, txStatus } from "@/lib/ardor/tx-types";

/**
 * Editorial-style transaction row: identicon + hash link + copy + status chip,
 * a type · chain subline, and the amount + fee. ChildChainBlock wrappers
 * (type −1) display the bundled child chain and its tx count instead of an
 * amount. `constants` supplies authoritative type labels (optional).
 */
export function TxRow({
  tx,
  nowMs,
  constants,
  className,
}: {
  tx: Transaction;
  nowMs: number;
  constants?: Constants;
  className?: string;
}) {
  const isBundle = isChildChainBlock(tx);
  const childChain = (tx.attachment?.chain as number | undefined) ?? tx.chain;
  const displayChain = isBundle ? childChain : tx.chain;
  const childCount = Array.isArray(tx.attachment?.childTransactionFullHashes)
    ? (tx.attachment!.childTransactionFullHashes as unknown[]).length
    : 0;

  // amount + fee are shown in two spots: a dedicated right column on ≥sm, and a
  // third stacked line on mobile (so a long amount can't overflow the card).
  const amount = isBundle ? (
    <span className="text-[12.5px] text-text-mid">
      {childCount} {childCount === 1 ? "transaction" : "transactions"}
    </span>
  ) : (
    <Mono className="text-[13.5px]">
      {formatAmount(tx.amountNQT, chainDecimals(tx.chain), 4)}
    </Mono>
  );
  const feeText = `fee ${formatAmount(tx.feeNQT, chainDecimals(tx.chain), 4)}`;

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl px-3.5 py-[11px] hover:bg-raised sm:items-center",
        className,
      )}
    >
      <Identicon seed={tx.fullHash} />
      <div className="min-w-0 flex-1">
        {/* line 1: hash · (copy on desktop) · status (status hugs the right on mobile) */}
        <div className="flex items-center gap-[7px]">
          <HashLink
            value={tx.fullHash}
            href={`/transaction/${tx.chain}/${tx.fullHash}`}
            head={12}
            tail={5}
            className="whitespace-nowrap"
          />
          <span className="hidden sm:inline-flex">
            <CopyButton value={tx.fullHash} />
          </span>
          <StatusChip status={txStatus(tx)} size="sm" className="ml-auto sm:ml-0" />
        </div>
        {/* line 2: type · chain · age */}
        <div className="mt-[5px] flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs text-text-low">{txLabel(tx, constants)}</span>
          <span className="text-text-low">·</span>
          <ChainTag chain={displayChain} />
          {tx.timestamp != null && (
            <>
              <span className="text-text-low">·</span>
              <TimeAgo
                ts={tx.timestamp}
                nowMs={nowMs}
                className="whitespace-nowrap text-[11px] text-text-low"
              />
            </>
          )}
        </div>
        {/* line 3 (mobile only): amount · fee, right-aligned */}
        <div className="mt-2 flex items-baseline justify-end gap-1.5 sm:hidden">
          {amount}
          <span className="text-[11px] text-text-low">·</span>
          <span className="text-[11px] text-text-low">{feeText}</span>
        </div>
      </div>
      <div className="hidden shrink-0 text-right sm:block">
        {amount}
        <div className="text-right text-[11px] text-text-low">{feeText}</div>
      </div>
    </div>
  );
}
