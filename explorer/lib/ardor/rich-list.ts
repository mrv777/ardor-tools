import "server-only";

import { readFile, stat } from "node:fs/promises";
import { unstable_cache } from "next/cache";
import { ARDOR_RICH_LIST_SNAPSHOT } from "./config";

const MAX_SNAPSHOT_BYTES = 5 * 1024 * 1024;
const ACCOUNT_ID = /^\d{1,20}$/;
const BALANCE = /^\d+$/;

export interface RichListEntry {
  account: string;
  accountRS: string;
  balanceNQT: string;
  lastChangedHeight: number;
  /** Self-declared on-chain account name, if any. */
  name?: string;
}

export interface RichListResult {
  height: number;
  block: string;
  generatedAt: number;
  chain: {
    id: number;
    name: string;
    decimals: number;
  };
  rows: RichListEntry[];
}

interface SnapshotDocument {
  height: number;
  block: string;
  generatedAt: number;
  chains: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
    ? value
    : null;
}

function parseDocument(value: unknown): SnapshotDocument | null {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.chains)) return null;
  const height = integer(value.height);
  const generatedAt = integer(value.generatedAt, 1, 8_640_000_000_000_000);
  if (height == null || generatedAt == null || typeof value.block !== "string" || !ACCOUNT_ID.test(value.block)) {
    return null;
  }
  return { height, block: value.block, generatedAt, chains: value.chains };
}

async function readSnapshot(path: string): Promise<SnapshotDocument | null> {
  if (!path) return null;
  try {
    const file = await stat(path);
    if (!file.isFile() || file.size <= 0 || file.size > MAX_SNAPSHOT_BYTES) return null;
    return parseDocument(JSON.parse(await readFile(path, "utf8")) as unknown);
  } catch {
    return null;
  }
}

const readCachedSnapshot = unstable_cache(
  readSnapshot,
  ["ardor-rich-list-snapshot-v1"],
  { revalidate: 30 },
);

function parseChain(
  value: unknown,
  chainId: number,
  snapshotHeight: number,
  limit: number,
): RichListResult["chain"] & { rows: RichListEntry[] } | null {
  if (!isRecord(value) || !Array.isArray(value.rows)) return null;
  const id = integer(value.id);
  const decimals = integer(value.decimals, 0, 18);
  if (id !== chainId || decimals == null || typeof value.name !== "string") return null;

  const rows: RichListEntry[] = [];
  const seen = new Set<string>();
  let previousBalance: bigint | null = null;
  for (const raw of value.rows.slice(0, limit)) {
    if (!isRecord(raw)) return null;
    const changed = integer(raw.lastChangedHeight, 0, snapshotHeight);
    if (
      typeof raw.account !== "string" ||
      !ACCOUNT_ID.test(raw.account) ||
      typeof raw.accountRS !== "string" ||
      raw.accountRS.length < 8 ||
      raw.accountRS.length > 64 ||
      typeof raw.balanceNQT !== "string" ||
      !BALANCE.test(raw.balanceNQT) ||
      changed == null ||
      seen.has(raw.accountRS)
    ) {
      return null;
    }

    const balance = BigInt(raw.balanceNQT);
    if (balance <= 0n || (previousBalance != null && balance > previousBalance)) return null;
    previousBalance = balance;
    seen.add(raw.accountRS);
    rows.push({
      account: raw.account,
      accountRS: raw.accountRS,
      balanceNQT: raw.balanceNQT,
      lastChangedHeight: changed,
      name: typeof raw.name === "string" && raw.name.length <= 1000 ? raw.name : undefined,
    });
  }

  return { id, name: value.name, decimals, rows };
}

/** Canonical confirmed balances from the node's H2-derived atomic snapshot. */
export async function getRichList(
  chainId: number,
  requestedLimit = 100,
): Promise<RichListResult | null> {
  if (!Number.isInteger(chainId) || chainId < 1) return null;
  const limit = Math.min(1000, Math.max(1, Math.floor(requestedLimit) || 100));
  const snapshot = await readCachedSnapshot(ARDOR_RICH_LIST_SNAPSHOT);
  if (!snapshot) return null;
  const chain = parseChain(snapshot.chains[String(chainId)], chainId, snapshot.height, limit);
  if (!chain) return null;
  return {
    height: snapshot.height,
    block: snapshot.block,
    generatedAt: snapshot.generatedAt,
    chain: { id: chain.id, name: chain.name, decimals: chain.decimals },
    rows: chain.rows,
  };
}
