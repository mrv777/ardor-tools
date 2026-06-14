import type { Constants, Transaction } from "./types";
import type { TxStatus } from "@/components/ardor/status-chip";

/**
 * Transaction type/subtype → human label. Authoritative names come from
 * getConstants.transactionTypes[type].subtypes[subtype].name (e.g.
 * "OrdinaryPayment", "ChildChainBlock", "AssetTransfer"); we humanize the
 * CamelCase. A static fallback covers the common types when constants aren't
 * to hand (e.g. client-side realtime rows).
 */

const FALLBACK: Record<string, string> = {
  "-1/0": "ChildChainBlock",
  "0/0": "OrdinaryPayment",
  "1/0": "ArbitraryMessage",
  "2/0": "AssetIssuance",
  "2/1": "AssetTransfer",
  "2/2": "AskOrderPlacement",
  "2/3": "BidOrderPlacement",
  "2/4": "AskOrderCancellation",
  "2/5": "BidOrderCancellation",
  "2/6": "DividendPayment",
  "2/7": "AssetDelete",
  "3/0": "DigitalGoodsListing",
  "3/1": "DigitalGoodsDelisting",
  "3/2": "DigitalGoodsPriceChange",
  "3/3": "DigitalGoodsQuantityChange",
  "3/4": "DigitalGoodsPurchase",
  "3/5": "DigitalGoodsDelivery",
  "3/6": "DigitalGoodsFeedback",
  "3/7": "DigitalGoodsRefund",
  "4/0": "EffectiveBalanceLeasing",
  "4/1": "SetPhasingOnly",
  "5/0": "CurrencyIssuance",
  "6/0": "ShufflingCreation",
  "7/0": "AliasAssignment",
  "8/0": "CoinExchangeOrderIssue",
  "8/1": "CoinExchangeOrderCancel",
};

/** Split "CamelCase"/"PascalCase" into spaced words. */
function humanize(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
}

export function txTypeName(
  type: number,
  subtype: number,
  constants?: Constants,
): string {
  const raw =
    (constants?.transactionTypes as
      | Record<string, { subtypes?: Record<string, { name?: string }> }>
      | undefined)?.[String(type)]?.subtypes?.[String(subtype)]?.name ??
    FALLBACK[`${type}/${subtype}`];
  return raw ? humanize(raw) : `Type ${type}/${subtype}`;
}

/** Convenience over a Transaction. */
export function txLabel(tx: Transaction, constants?: Constants): string {
  return txTypeName(tx.type, tx.subtype, constants);
}

/**
 * Derive a display status. A tx is confirmed once it is included in a block —
 * a tx in the chain tip block legitimately reports `confirmations: 0`, so block
 * presence (not the confirmation count) is the signal. Unconfirmed (mempool)
 * txs have no block; an errorMessage marks a failed (but included) transaction.
 */
export function txStatus(tx: Transaction): TxStatus {
  if (tx.errorMessage) return "failed";
  if (tx.block == null) return "unconfirmed";
  return "confirmed";
}

/** True for the ChildChainBlock wrapper (type −1) that bundles child txs. */
export function isChildChainBlock(tx: Transaction): boolean {
  return tx.type === -1;
}
