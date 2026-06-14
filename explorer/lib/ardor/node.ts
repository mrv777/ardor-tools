import "server-only";

import { cache } from "react";
import { ARDOR_NODE_URL, MAX_API_RECORDS, REVALIDATE } from "./config";
import {
  type Account,
  type Balance,
  type Block,
  type BlockchainStatus,
  type BlocksResponse,
  type Constants,
  type NextBlockGenerators,
  type Transaction,
  type TransactionsResponse,
  type UnconfirmedTransactionsResponse,
  type Asset,
  type AssetsResponse,
  type AccountAssetsResponse,
  type OrdersResponse,
  type Order,
  type TradesResponse,
  type Trade,
  type Peer,
  type PeersResponse,
  type BundlerRate,
  type BundlerRatesResponse,
  type DGSGood,
  type DGSGoodsResponse,
  type DGSPurchase,
  type DGSPurchasesResponse,
  type Poll,
  type PollsResponse,
  type PollResult,
  type TaggedData,
  type TaggedDataResponse,
  type ReadMessageResponse,
  type CoinExchangeOrder,
  type CoinExchangeOrdersResponse,
  type CoinExchangeTrade,
  type CoinExchangeTradesResponse,
  isApiError,
} from "./types";

/** Thrown when the node returns an error envelope or an HTTP failure. */
export class ArdorApiError extends Error {
  constructor(
    message: string,
    readonly errorCode?: number,
    readonly requestType?: string,
  ) {
    super(message);
    this.name = "ArdorApiError";
  }
}

type ParamValue = string | number | boolean | undefined | null;

interface RequestOptions {
  /** seconds; passed to Next's fetch cache. Defaults to REVALIDATE.short. */
  revalidate?: number;
  signal?: AbortSignal;
}

/**
 * Core node call. Issues `GET ${ARDOR_NODE_URL}/nxt?requestType=...` with the
 * given params (undefined/null dropped). Server-side only — base URL and the
 * node's address never reach the browser.
 */
export async function nodeRequest<T>(
  requestType: string,
  params: Record<string, ParamValue> = {},
  opts: RequestOptions = {},
): Promise<T> {
  const url = new URL(`${ARDOR_NODE_URL}/nxt`);
  url.searchParams.set("requestType", requestType);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }

  const res = await fetch(url, {
    signal: opts.signal,
    headers: { Accept: "application/json" },
    next: { revalidate: opts.revalidate ?? REVALIDATE.short },
  });

  if (!res.ok) {
    throw new ArdorApiError(
      `Node HTTP ${res.status} for ${requestType}`,
      undefined,
      requestType,
    );
  }

  const json = (await res.json()) as unknown;
  if (isApiError(json)) {
    throw new ArdorApiError(
      json.errorDescription || json.error || `Node error for ${requestType}`,
      json.errorCode,
      requestType,
    );
  }
  return json as T;
}

/** Clamp a page window to the node's 100-records-per-request ceiling. */
export function pageWindow(firstIndex = 0, pageSize = MAX_API_RECORDS) {
  const size = Math.min(Math.max(pageSize, 1), MAX_API_RECORDS);
  return { firstIndex, lastIndex: firstIndex + size - 1 };
}

/* ------------------------------------------------------------------ *
 *  Typed convenience wrappers for the requestTypes used across the app
 *  (feature → endpoint map).
 * ------------------------------------------------------------------ */

export function getBlockchainStatus(opts?: RequestOptions) {
  return nodeRequest<BlockchainStatus>(
    "getBlockchainStatus",
    {},
    { revalidate: REVALIDATE.tip, ...opts },
  );
}

export function getConstants(opts?: RequestOptions) {
  return nodeRequest<Constants>(
    "getConstants",
    {},
    { revalidate: REVALIDATE.constants, ...opts },
  );
}

export function getBlock(
  params: { block?: string; height?: number; includeTransactions?: boolean },
  opts?: RequestOptions,
) {
  return nodeRequest<Block>(
    "getBlock",
    { ...params },
    // Recent blocks are reorg-able, so don't cache as immutable (see REVALIDATE).
    { revalidate: REVALIDATE.recent, ...opts },
  );
}

export async function getBlocks(
  params: {
    firstIndex?: number;
    lastIndex?: number;
    includeTransactions?: boolean;
    timestamp?: number;
  } = {},
  opts?: RequestOptions,
) {
  const res = await nodeRequest<BlocksResponse>(
    "getBlocks",
    { ...params },
    { revalidate: REVALIDATE.tip, ...opts },
  );
  return res.blocks;
}

export function getTransaction(
  params: { chain: number; fullHash: string },
  opts?: RequestOptions,
) {
  return nodeRequest<Transaction>(
    "getTransaction",
    { ...params },
    // A reorg can orphan a once-confirmed tx, so don't cache as immutable.
    { revalidate: REVALIDATE.recent, ...opts },
  );
}

export async function getUnconfirmedTransactions(
  params: { chain?: number; account?: string } = {},
  opts?: RequestOptions,
) {
  const res = await nodeRequest<UnconfirmedTransactionsResponse>(
    "getUnconfirmedTransactions",
    { ...params },
    { revalidate: REVALIDATE.tip, ...opts },
  );
  return res.unconfirmedTransactions;
}

export function getAccount(
  params: { account: string },
  opts?: RequestOptions,
) {
  return nodeRequest<Account>(
    "getAccount",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
}

export function getBalance(
  params: { chain: number; account: string },
  opts?: RequestOptions,
) {
  return nodeRequest<Balance>(
    "getBalance",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
}

export async function getAccountAssets(
  params: { account: string },
  opts?: RequestOptions,
) {
  const res = await nodeRequest<AccountAssetsResponse>(
    "getAccountAssets",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.accountAssets;
}

export async function getAllAssets(
  params: { chain: number; firstIndex?: number; lastIndex?: number } = { chain: 2 },
  opts?: RequestOptions,
) {
  const res = await nodeRequest<AssetsResponse>(
    "getAllAssets",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.assets;
}

export function getNextBlockGenerators(
  params: { limit?: number } = {},
  opts?: RequestOptions,
) {
  return nodeRequest<NextBlockGenerators>(
    "getNextBlockGenerators",
    { ...params },
    { revalidate: REVALIDATE.tip, ...opts },
  );
}

/**
 * Per-account, per-chain transaction history. The node REQUIRES `account`
 * here (it is not a global firehose — confirmed live).
 */
export async function getBlockchainTransactions(
  params: {
    chain: number;
    account: string;
    firstIndex?: number;
    lastIndex?: number;
    type?: number;
    subtype?: number;
  },
  opts?: RequestOptions,
) {
  const res = await nodeRequest<TransactionsResponse>(
    "getBlockchainTransactions",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.transactions;
}

/**
 * Global "latest transactions" feed. There is no node endpoint that lists all
 * transactions for a chain without an account, so we flatten the parent-chain
 * transactions out of the most recent blocks (newest-first). These are
 * parent-level (Fxt) transactions — including ChildChainBlock wrappers that
 * bundle child-chain txs (drill into those via the tx detail page).
 */
export async function getLatestTransactions(
  limit = 12,
  scanBlocks = 30,
  opts?: RequestOptions,
): Promise<Transaction[]> {
  const blocks = await getBlocks(
    { firstIndex: 0, lastIndex: Math.min(scanBlocks, MAX_API_RECORDS) - 1, includeTransactions: true },
    opts,
  );
  const txs = blocks
    .flatMap((b) => b.transactions ?? [])
    .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
  return txs.slice(0, limit);
}

/** Asset detail with holder/trade/transfer counts. */
export function getAsset(
  params: { asset: string; includeCounts?: boolean },
  opts?: RequestOptions,
) {
  return nodeRequest<Asset>(
    "getAsset",
    { includeCounts: true, ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
}

export async function getAskOrders(
  params: { asset: string; firstIndex?: number; lastIndex?: number },
  opts?: RequestOptions,
): Promise<Order[]> {
  const res = await nodeRequest<OrdersResponse>(
    "getAskOrders",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.askOrders ?? [];
}

export async function getBidOrders(
  params: { asset: string; firstIndex?: number; lastIndex?: number },
  opts?: RequestOptions,
): Promise<Order[]> {
  const res = await nodeRequest<OrdersResponse>(
    "getBidOrders",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.bidOrders ?? [];
}

export async function getTrades(
  params: {
    asset?: string;
    account?: string;
    chain?: number;
    firstIndex?: number;
    lastIndex?: number;
  },
  opts?: RequestOptions,
): Promise<Trade[]> {
  const res = await nodeRequest<TradesResponse>(
    "getTrades",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.trades;
}

/** Holders of an asset (account + quantity), highest stake first per the node. */
export async function getAssetAccounts(
  params: { asset: string; firstIndex?: number; lastIndex?: number },
  opts?: RequestOptions,
) {
  const res = await nodeRequest<AccountAssetsResponse>(
    "getAssetAccounts",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.accountAssets;
}

/* ------------------------------------------------------------------ *
 *  Phase 2: network, marketplace, polls, cloud
 * ------------------------------------------------------------------ */

export async function getPeers(
  params: { active?: boolean; includePeerInfo?: boolean; state?: string } = {},
  opts?: RequestOptions,
): Promise<Peer[]> {
  const res = await nodeRequest<PeersResponse>(
    "getPeers",
    { includePeerInfo: true, ...params },
    { revalidate: REVALIDATE.tip, ...opts },
  );
  return res.peers;
}

export async function getBundlerRates(opts?: RequestOptions): Promise<BundlerRate[]> {
  const res = await nodeRequest<BundlerRatesResponse>(
    "getBundlerRates",
    {},
    { revalidate: REVALIDATE.tip, ...opts },
  );
  return res.rates ?? [];
}

export async function getDGSGoods(
  params: {
    chain: number;
    firstIndex?: number;
    lastIndex?: number;
    inStockOnly?: boolean;
    seller?: string;
  },
  opts?: RequestOptions,
): Promise<DGSGood[]> {
  const res = await nodeRequest<DGSGoodsResponse>(
    "getDGSGoods",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.goods;
}

export async function searchDGSGoods(
  params: { chain: number; query?: string; tag?: string; inStockOnly?: boolean; firstIndex?: number; lastIndex?: number },
  opts?: RequestOptions,
): Promise<DGSGood[]> {
  const res = await nodeRequest<DGSGoodsResponse>(
    "searchDGSGoods",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.goods ?? [];
}

export function getDGSGood(
  params: { chain: number; goods: string; includeCounts?: boolean },
  opts?: RequestOptions,
) {
  return nodeRequest<DGSGood>(
    "getDGSGood",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
}

export async function getDGSGoodsPurchases(
  params: {
    chain: number;
    goods: string;
    firstIndex?: number;
    lastIndex?: number;
    completed?: boolean;
    withPublicFeedbacksOnly?: boolean;
  },
  opts?: RequestOptions,
): Promise<DGSPurchase[]> {
  const res = await nodeRequest<DGSPurchasesResponse>(
    "getDGSGoodsPurchases",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.purchases ?? [];
}

export async function getPolls(
  params: { chain: number; firstIndex?: number; lastIndex?: number; finishedOnly?: boolean; includeFinished?: boolean },
  opts?: RequestOptions,
): Promise<Poll[]> {
  const res = await nodeRequest<PollsResponse>(
    "getPolls",
    { includeFinished: true, ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.polls;
}

export function getPoll(
  params: { chain: number; poll: string },
  opts?: RequestOptions,
) {
  return nodeRequest<Poll>(
    "getPoll",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
}

export function getPollResult(
  params: { chain: number; poll: string },
  opts?: RequestOptions,
) {
  return nodeRequest<PollResult>(
    "getPollResult",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
}

export async function getAllTaggedData(
  params: { chain: number; firstIndex?: number; lastIndex?: number },
  opts?: RequestOptions,
): Promise<TaggedData[]> {
  const res = await nodeRequest<TaggedDataResponse>(
    "getAllTaggedData",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.data;
}

export async function searchTaggedData(
  params: { chain: number; query?: string; tag?: string; channel?: string; firstIndex?: number; lastIndex?: number },
  opts?: RequestOptions,
): Promise<TaggedData[]> {
  const res = await nodeRequest<TaggedDataResponse>(
    "searchTaggedData",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.data ?? [];
}

export function getTaggedData(
  params: { chain: number; transactionFullHash: string; retrieve?: boolean },
  opts?: RequestOptions,
) {
  return nodeRequest<TaggedData>(
    "getTaggedData",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
}

/**
 * Decode a transaction's attached message. Returns the cleaned plaintext for
 * public/prunable messages (handles encoding better than the raw attachment).
 * Encrypted messages need the sender/recipient's keys, so no plaintext comes
 * back for those — callers should fall back to an "encrypted" note.
 */
export function readMessage(
  params: { chain: number; transactionFullHash: string },
  opts?: RequestOptions,
) {
  return nodeRequest<ReadMessageResponse>(
    "readMessage",
    { ...params },
    { revalidate: REVALIDATE.immutable, ...opts },
  );
}

/* ------------------------------------------------------------------ *
 *  Coin exchange (child-chain DEX) — chain↔chain coin trading
 * ------------------------------------------------------------------ */

export async function getCoinExchangeOrders(
  params: { chain: number; exchange?: number; account?: string; firstIndex?: number; lastIndex?: number },
  opts?: RequestOptions,
): Promise<CoinExchangeOrder[]> {
  const res = await nodeRequest<CoinExchangeOrdersResponse>(
    "getCoinExchangeOrders",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.orders ?? [];
}

export async function getCoinExchangeTrades(
  params: { chain: number; exchange?: number; account?: string; firstIndex?: number; lastIndex?: number },
  opts?: RequestOptions,
): Promise<CoinExchangeTrade[]> {
  const res = await nodeRequest<CoinExchangeTradesResponse>(
    "getCoinExchangeTrades",
    { ...params },
    { revalidate: REVALIDATE.short, ...opts },
  );
  return res.trades ?? [];
}

/**
 * Per-request-cached getConstants. Many pages need the chain catalog + tx-type
 * labels; React `cache` dedupes the call within a single render pass.
 */
export const getCachedConstants = cache(() => getConstants());
