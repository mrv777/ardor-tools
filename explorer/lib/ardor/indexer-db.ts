import "server-only";

import { MongoClient, type Db } from "mongodb";

/**
 * Read path for the Option-B indexer's Mongo collections (written by
 * indexer/index.mjs into the existing `ardor` DB). Powers the rich list and the
 * dashboard's Active-Accounts / Daily-Transactions charts. All accessors
 * degrade to empty/null if Mongo or the indexed data is unavailable (e.g. local
 * dev with no Mongo), so pages render without it.
 */

const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017";
const DB_NAME = process.env.INDEXER_DB || "ardor";

// Cache the client across requests/HMR (a single pooled connection).
const g = globalThis as unknown as { _ardorMongo?: Promise<MongoClient> };

async function getDb(): Promise<Db | null> {
  try {
    if (!g._ardorMongo) {
      g._ardorMongo = MongoClient.connect(MONGO_URL, {
        serverSelectionTimeoutMS: 1500,
      });
    }
    const client = await g._ardorMongo;
    return client.db(DB_NAME);
  } catch {
    g._ardorMongo = undefined;
    return null;
  }
}

export interface RichListEntry {
  accountRS: string;
  balanceNQT: string;
  coins: number;
  /** self-declared on-chain account name, if any */
  name?: string;
}

/** Top accounts by balance on a chain (descending). Empty if not indexed. */
export async function getRichList(chainId: number, limit = 100): Promise<RichListEntry[]> {
  const db = await getDb();
  if (!db) return [];
  try {
    const key = `bc.${chainId}`;
    const docs = await db
      .collection("idx_accounts")
      .find({ [key]: { $gt: 0 } })
      .sort({ [key]: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => ({
      accountRS: String(d._id),
      balanceNQT: d.bal?.[String(chainId)] ?? "0",
      coins: d.bc?.[String(chainId)] ?? 0,
      name: d.name || undefined,
    }));
  } catch {
    return [];
  }
}

export interface DailyPoint {
  day: string;
  tx: number;
  activeAccounts: number;
}

function lastNDays(n: number): string[] {
  const out: string[] = [];
  const now = Date.now();
  for (let i = n - 1; i >= 0; i--) {
    out.push(new Date(now - i * 86400000).toISOString().slice(0, 10));
  }
  return out;
}

/** Per-day tx counts + distinct active accounts for the last `days` (ascending). */
export async function getDailySeries(days = 14): Promise<DailyPoint[]> {
  const db = await getDb();
  if (!db) return [];
  try {
    const wanted = lastNDays(days);
    const txDocs = await db
      .collection<{ _id: string; tx?: number }>("idx_daily")
      .find({ _id: { $in: wanted } })
      .toArray();
    const txByDay = new Map(txDocs.map((d) => [String(d._id), Number(d.tx) || 0]));

    const acctCounts = await db
      .collection("idx_daily_acct")
      .aggregate([
        { $match: { day: { $in: wanted } } },
        { $group: { _id: "$day", n: { $sum: 1 } } },
      ])
      .toArray();
    const acctByDay = new Map(acctCounts.map((d) => [String(d._id), Number(d.n) || 0]));

    return wanted.map((day) => ({
      day,
      tx: txByDay.get(day) ?? 0,
      activeAccounts: acctByDay.get(day) ?? 0,
    }));
  } catch {
    return [];
  }
}

/** Indexer cursor height (how far the indexer has progressed), or null. */
export async function getIndexerHeight(): Promise<number | null> {
  const db = await getDb();
  if (!db) return null;
  try {
    const c = await db.collection("idx_state").findOne({ _id: "cursor" as never });
    return c ? Number(c.lastHeight) : null;
  } catch {
    return null;
  }
}
