/**
 * TypeScript shapes for the Ardor 2.6.2 NXT-style HTTP API (node :27876) and
 * the ardorApi markets service (:3003). These are the highest-leverage
 * correctness investment — they describe what the node
 * actually returns. Amounts are string-encoded smallest-units (NQT/QNT); the
 * per-chain decimal count (which varies — AEUR/GPS = 4, others = 8) lives in
 * `getConstants` and must be applied when formatting.
 */

/** Every node response can instead be an error envelope. */
export interface ApiError {
  errorCode?: number;
  errorDescription?: string;
  error?: string;
  /** present on most responses; ms the node spent serving the request */
  requestProcessingTime?: number;
}

export type ApiResponse<T> = (T & { requestProcessingTime?: number }) | ApiError;

export function isApiError(r: unknown): r is ApiError {
  return (
    typeof r === "object" &&
    r !== null &&
    ("errorCode" in r || "errorDescription" in r || "error" in r)
  );
}

/* ------------------------------------------------------------------ *
 *  Blockchain status / constants
 * ------------------------------------------------------------------ */

export interface BlockchainStatus {
  application: string;
  version: string;
  time: number;
  lastBlock: string;
  cumulativeDifficulty: string;
  numberOfBlocks: number;
  lastBlockchainFeeder: string;
  lastBlockchainFeederHeight: number;
  isScanning: boolean;
  isDownloading: boolean;
  maxRollback: number;
  currentMinRollbackHeight: number;
  isTestnet: boolean;
  maxPrunableLifetime: number;
  includeExpiredPrunable: boolean;
  correctInvalidFees: boolean;
  ledgerTrimKeep: number;
  /** "UP_TO_DATE" | "DOWNLOADING" | "FORK" — FORK is transient after restart */
  blockchainState: string;
}

/** Per-chain metadata + feature gating (getConstants → chainProperties[id]). */
export interface ChainProperties {
  name: string;
  decimals: number;
  /** smallest-unit value of one whole coin, e.g. "100000000" for 8 decimals */
  ONE_COIN: string;
  totalAmount?: string;
  /** "PARENT_CHAIN" | "CHILD_CHAIN" | undefined — permissioned chains report this */
  permissionPolicy?: string;
  /** transaction type/subtype names disabled on this chain */
  disabledTransactionTypes?: string[];
  /** API tag groups disabled on this chain (drives feature-tab gating) */
  disabledAPITags?: string[];
  masterAdminPublicKey?: string;
}

export interface Constants {
  genesisBlockId: string;
  genesisAccountId: string;
  epochBeginning: number;
  maxBlockPayloadLength: number;
  maxArbitraryMessageLength: number;
  maxPrunableMessageLength: number;
  /** name → numeric chain id, e.g. { ARDR: 1, IGNIS: 2, ... } */
  chains: Record<string, number>;
  /** numeric chain id → its properties */
  chainProperties: Record<string, ChainProperties>;
  transactionTypes?: unknown;
  requestTypes?: Record<string, unknown>;
  peerStates?: string[];
  [key: string]: unknown;
}

/* ------------------------------------------------------------------ *
 *  Blocks
 * ------------------------------------------------------------------ */

export interface Block {
  block: string;
  height: number;
  timestamp: number;
  numberOfTransactions: number;
  /** total fee in FXT (parent-chain) smallest units */
  totalFeeFQT: string;
  generator: string;
  generatorRS: string;
  generatorPublicKey?: string;
  generationSignature: string;
  blockSignature: string;
  payloadHash: string;
  payloadLength: number;
  baseTarget: string;
  cumulativeDifficulty: string;
  previousBlock?: string;
  nextBlock?: string;
  previousBlockHash?: string;
  version: number;
  /** present when includeTransactions=true */
  transactions?: Transaction[];
}

export interface BlocksResponse {
  blocks: Block[];
  requestProcessingTime?: number;
}

/* ------------------------------------------------------------------ *
 *  Transactions
 * ------------------------------------------------------------------ */

/** Attachment shape is type-dependent; keep it open but indexable. */
export type Attachment = Record<string, unknown> & {
  "version.OrdinaryPayment"?: number;
  message?: string;
  messageIsText?: boolean;
  encryptedMessage?: { data: string; nonce: string; isText?: boolean };
};

export interface Transaction {
  /** numeric chain id this transaction belongs to */
  chain: number;
  type: number;
  subtype: number;
  phased: boolean;
  timestamp: number;
  deadline: number;
  senderPublicKey?: string;
  recipient?: string;
  recipientRS?: string;
  amountNQT: string;
  feeNQT: string;
  signature?: string;
  signatureHash?: string;
  fullHash: string;
  /** parent FxtTransaction full hash, for bundled child transactions */
  fxtTransactionFullHash?: string;
  bundlerRS?: string;
  height: number;
  version: number;
  ecBlockId?: string;
  ecBlockHeight?: number;
  sender: string;
  senderRS: string;
  /** block id the tx was included in (absent while unconfirmed) */
  block?: string;
  blockTimestamp?: number;
  transactionIndex?: number;
  confirmations?: number;
  approved?: boolean;
  attachment?: Attachment;
  errorMessage?: string;
}

export interface TransactionsResponse {
  transactions: Transaction[];
  requestProcessingTime?: number;
}

export interface UnconfirmedTransactionsResponse {
  unconfirmedTransactions: Transaction[];
  requestProcessingTime?: number;
}

/* ------------------------------------------------------------------ *
 *  Accounts
 * ------------------------------------------------------------------ */

export interface Account {
  account: string;
  accountRS: string;
  publicKey?: string;
  name?: string;
  description?: string;
  /** balances are parent-chain (FXT) here; child balances via getBalance */
  forgedBalanceFQT?: string;
  balanceFQT?: string;
  unconfirmedBalanceFQT?: string;
}

export interface Balance {
  balanceNQT: string;
  unconfirmedBalanceNQT: string;
  requestProcessingTime?: number;
}

export interface AccountAsset {
  asset: string;
  name?: string;
  decimals: number;
  quantityQNT: string;
  unconfirmedQuantityQNT: string;
  /** present on getAssetAccounts (holders) responses */
  account?: string;
  accountRS?: string;
}

export interface AccountAssetsResponse {
  accountAssets: AccountAsset[];
  requestProcessingTime?: number;
}

/* ------------------------------------------------------------------ *
 *  Assets / asset exchange
 * ------------------------------------------------------------------ */

export interface Asset {
  asset: string;
  name: string;
  description?: string;
  decimals: number;
  quantityQNT: string;
  initialQuantityQNT?: string;
  account: string;
  accountRS: string;
  numberOfAccounts?: number;
  numberOfTransfers?: number;
  numberOfTrades?: number;
  chain?: number;
}

export interface AssetsResponse {
  assets: Asset[];
  requestProcessingTime?: number;
}

export interface Order {
  order: string;
  asset: string;
  account: string;
  accountRS: string;
  quantityQNT: string;
  priceNQTPerShare: string;
  height: number;
  transactionFullHash?: string;
  type?: "ask" | "bid";
  chain?: number;
}

export interface OrdersResponse {
  askOrders?: Order[];
  bidOrders?: Order[];
  requestProcessingTime?: number;
}

export interface Trade {
  asset: string;
  block: string;
  height: number;
  timestamp: number;
  quantityQNT: string;
  priceNQTPerShare: string;
  askOrder: string;
  bidOrder: string;
  buyer: string;
  buyerRS: string;
  seller: string;
  sellerRS: string;
  isBuy?: boolean;
  chain?: number;
}

export interface TradesResponse {
  trades: Trade[];
  requestProcessingTime?: number;
}

/* ------------------------------------------------------------------ *
 *  Network / forging
 * ------------------------------------------------------------------ */

export interface Peer {
  address: string;
  announcedAddress?: string;
  state: number;
  application?: string;
  version?: string;
  platform?: string;
  lastUpdated?: number;
  lastConnectAttempt?: number;
  inbound?: boolean;
  services?: string[];
  blockchainState?: string;
  /** P2P (peer) port. */
  port?: number;
  /** Open HTTP API port, only present when the peer announces one. */
  apiPort?: number;
  /** Open HTTPS API port, only present when the peer announces one. */
  apiSSLPort?: number;
  blacklisted?: boolean;
  downloadedVolume?: number;
  uploadedVolume?: number;
}

export interface PeersResponse {
  peers: Peer[];
  requestProcessingTime?: number;
}

export interface NextGenerator {
  account: string;
  accountRS: string;
  effectiveBalanceFXT: number;
  hitTime: number;
  deadline: number;
}

export interface NextBlockGenerators {
  activeCount: number;
  lastBlock: string;
  timestamp: number;
  height: number;
  generators: NextGenerator[];
  requestProcessingTime?: number;
}

/* ------------------------------------------------------------------ *
 *  Coin exchange (child-chain DEX — stands in for missing CMC tickers)
 * ------------------------------------------------------------------ */

export interface CoinExchangeOrder {
  order: string;
  orderFullHash: string;
  /** chain whose coin is being sold */
  chain: number;
  /** chain whose coin is being bought */
  exchange: number;
  account: string;
  accountRS: string;
  quantityQNT: string;
  /** ask price, in the exchange chain's NQT per 1 whole `chain` coin */
  askNQTPerCoin: string;
  bidNQTPerCoin: string;
  exchangeQNT: string;
}

export interface CoinExchangeOrdersResponse {
  orders: CoinExchangeOrder[];
  requestProcessingTime?: number;
}

export interface CoinExchangeTrade {
  chain: number;
  exchange: number;
  orderFullHash: string;
  matchFullHash: string;
  account: string;
  accountRS: string;
  quantityQNT: string;
  priceNQTPerCoin: string;
  /** human-readable rate string the node provides */
  exchangeRate: string;
  block: string;
  height: number;
  timestamp: number;
}

export interface CoinExchangeTradesResponse {
  trades: CoinExchangeTrade[];
  requestProcessingTime?: number;
}

export interface BundlerRate {
  chain: number;
  account: string;
  accountRS: string;
  minRateNQTPerFXT: string;
  currentFeeLimitFQT?: string;
  totalFeesLimitFQT?: string;
}

export interface BundlerRatesResponse {
  rates: BundlerRate[];
  requestProcessingTime?: number;
}

/* ------------------------------------------------------------------ *
 *  DGS marketplace (goods)
 * ------------------------------------------------------------------ */

export interface DGSGood {
  goods: string;
  name: string;
  description?: string;
  tags?: string;
  priceNQT: string;
  quantity: number;
  seller: string;
  sellerRS: string;
  delisted: boolean;
  timestamp: number;
  numberOfPurchases?: number;
  numberOfPublicFeedbacks?: number;
  hasImage?: boolean;
  chain?: number;
}

export interface DGSGoodsResponse {
  goods: DGSGood[];
  requestProcessingTime?: number;
}

export interface DGSPurchase {
  purchase: string;
  goods: string;
  name?: string;
  seller: string;
  sellerRS: string;
  buyer: string;
  buyerRS: string;
  quantity: number;
  priceNQT: string;
  pending: boolean;
  publicFeedbacks?: string[];
  deliveryDeadlineTimestamp?: number;
  timestamp?: number;
  chain?: number;
}

export interface DGSPurchasesResponse {
  purchases: DGSPurchase[];
  requestProcessingTime?: number;
}

/* ------------------------------------------------------------------ *
 *  Polls / voting
 * ------------------------------------------------------------------ */

export interface Poll {
  poll: string;
  name: string;
  description?: string;
  account?: string;
  accountRS?: string;
  finishHeight: number;
  votingModel: number;
  minNumberOfOptions?: number;
  maxNumberOfOptions?: number;
  minRangeValue?: number;
  maxRangeValue?: number;
  options: string[];
  finished?: boolean;
  timestamp: number;
  chain?: number;
}

export interface PollsResponse {
  polls: Poll[];
  requestProcessingTime?: number;
}

export interface PollResult {
  poll: string;
  votingModel: number;
  results: { result: string; weight: string }[];
  options: string[];
  finished?: boolean;
  requestProcessingTime?: number;
}

/* ------------------------------------------------------------------ *
 *  Cloud / tagged data (prunable)
 * ------------------------------------------------------------------ */

export interface TaggedData {
  transactionFullHash: string;
  name: string;
  description?: string;
  tags?: string;
  type?: string;
  channel?: string;
  filename?: string;
  account?: string;
  accountRS?: string;
  timestamp?: number;
  isText?: boolean;
  chain?: number;
}

export interface TaggedDataResponse {
  data: TaggedData[];
  requestProcessingTime?: number;
}

/** Decoded message from `readMessage` (plaintext only; encrypted needs keys). */
export interface ReadMessageResponse {
  message?: string;
  messageIsText?: boolean;
  messageIsPrunable?: boolean;
  encryptedMessage?: string;
  encryptedMessageIsPrunable?: boolean;
  errorCode?: number;
  errorDescription?: string;
}

/* ------------------------------------------------------------------ *
 *  Markets (ardorApi :3003 → Mongo). Tracks ARDR only, vs usd/btc/eur/cny.
 *  Lookup key: lowercased full name + currency (e.g. /markets/ardor/usd).
 * ------------------------------------------------------------------ */

export interface MarketTicker {
  name: string;
  symbol: string;
  /** quote currency: "usd" | "btc" | "eur" | "cny" */
  type: string;
  price: number;
  day_volume: number;
  market_cap: number;
  supply: number;
  date: string;
  [key: string]: unknown;
}

/** History is an array of tickers, newest-first (~20-min granularity). */
export type MarketHistoryPoint = MarketTicker;

/** Derived summary the price hero consumes (24h change computed from history). */
export interface MarketSummary {
  price: number;
  marketCap: number;
  dayVolume: number;
  supply: number;
  currency: string;
  /** percent change vs ~24h ago, computed from history (null if unavailable) */
  change24h: number | null;
  date: string;
}
