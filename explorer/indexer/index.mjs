/**
 * Ardor activity indexer.
 *
 * Follows the chain forward over the stable HTTP API and maintains, in the
 * existing Mongo `ardor` DB (collections prefixed `idx_`):
 *   - idx_daily        per-day transaction counts        → Daily Transactions
 *   - idx_daily_acct   per-day (day,account) occurrences → Active Accounts
 *   - idx_state        the block cursor + checkpoints
 *
 * Upgrade-proof: HTTP API only, no H2/JDBC. Runs as its own pm2 process so it
 * never touches the explorer or the live markets API. Idempotent per block
 * (the cursor only advances after a block is committed), so restarts are safe.
 *
 * Rich-list balances are intentionally not maintained here. The explorer reads
 * the canonical SELECT-only snapshot produced inside the Ardor JVM instead,
 * avoiding hundreds of per-account API calls each poll cycle.
 *
 * Known approximation (documented in the UI):
 *   - "Active accounts" is counted from parent-block participants (generators +
 *     parent-tx senders/recipients). Per-child-chain user accounts inside a
 *     ChildChainBlock are not expanded (would be an N+1 fetch per block).
 */
import { MongoClient } from "mongodb";

const NODE = (process.env.ARDOR_NODE_URL || "http://127.0.0.1:27876").replace(/\/+$/, "");
const MONGO = process.env.MONGO_URL || "mongodb://127.0.0.1:27017";
const DB = process.env.INDEXER_DB || "ardor";
const BATCH = Number(process.env.INDEXER_BATCH || 50); // blocks per cycle
const POLL_MS = Number(process.env.INDEXER_POLL_MS || 20000);
// Default start: only set on a fresh DB. 0 = from genesis (heavy); override via
// INDEXER_START_HEIGHT to begin near the tip for a fast, useful bootstrap.
const START_HEIGHT = process.env.INDEXER_START_HEIGHT
  ? Number(process.env.INDEXER_START_HEIGHT)
  : null;

const EPOCH = Date.UTC(2018, 0, 1);
const dayOf = (ts) => new Date(EPOCH + ts * 1000).toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function node(requestType, params = {}) {
  const u = new URL(`${NODE}/nxt`);
  u.searchParams.set("requestType", requestType);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  const res = await fetch(u, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${requestType}`);
  const j = await res.json();
  if (j && j.errorCode) throw new Error(`${requestType}: ${j.errorDescription || j.error}`);
  return j;
}

async function main() {
  const client = await MongoClient.connect(MONGO);
  const db = client.db(DB);
  const daily = db.collection("idx_daily");
  const dailyAcct = db.collection("idx_daily_acct");
  const state = db.collection("idx_state");

  // indexes (idempotent)
  await dailyAcct.createIndex({ day: 1 });

  let cursor = await state.findOne({ _id: "cursor" });
  if (!cursor) {
    const status = await node("getBlockchainStatus");
    const tip = status.numberOfBlocks;
    const start = START_HEIGHT != null ? START_HEIGHT : Math.max(0, tip - 1440); // ~1 day if not set
    cursor = { _id: "cursor", lastHeight: start };
    await state.replaceOne({ _id: "cursor" }, cursor, { upsert: true });
    log(`fresh start at height ${start} (tip ${tip})`);
  }

  log(`indexer up — NODE=${NODE} DB=${DB} cursor=${cursor.lastHeight}`);

  for (;;) {
    try {
      const status = await node("getBlockchainStatus");
      const tip = status.numberOfBlocks;

      if (cursor.lastHeight >= tip - 1) {
        await sleep(POLL_MS);
        continue;
      }

      // getBlocks is newest-first by index with no height range, so walk by
      // height with getBlock for deterministic forward progress.
      const from = cursor.lastHeight + 1;
      const to = Math.min(tip - 1, cursor.lastHeight + BATCH);

      for (let h = from; h <= to; h++) {
        const block = await node("getBlock", { height: h, includeTransactions: true });
        await processBlock(block, { daily, dailyAcct });
        cursor.lastHeight = h;
      }
      await state.updateOne({ _id: "cursor" }, { $set: { lastHeight: cursor.lastHeight } });
      log(`indexed ${from}..${to} (tip ${tip})`);
    } catch (err) {
      log("cycle error:", err.message);
      await sleep(POLL_MS);
    }
  }
}

async function processBlock(block, { daily, dailyAcct }) {
  const day = dayOf(block.timestamp);
  const seen = new Set();
  if (block.generatorRS) seen.add(block.generatorRS);

  let txCount = 0;
  for (const tx of block.transactions ?? []) {
    if (tx.type === -1) {
      const kids = tx.attachment?.childTransactionFullHashes;
      txCount += Array.isArray(kids) ? kids.length : 1;
    } else {
      txCount += 1;
    }
    if (tx.senderRS) seen.add(tx.senderRS);
    if (tx.recipientRS) seen.add(tx.recipientRS);
  }

  // daily tx count (cursor never reprocesses a block, so $inc is safe)
  await daily.updateOne({ _id: day }, { $inc: { tx: txCount } }, { upsert: true });

  // daily distinct accounts (idempotent on {day,acct})
  if (seen.size) {
    const ops = [...seen].map((acct) => ({
      updateOne: {
        filter: { _id: `${day}|${acct}` },
        update: { $set: { day, acct } },
        upsert: true,
      },
    }));
    await dailyAcct.bulkWrite(ops, { ordered: false }).catch(() => {});
  }
}

main().catch((e) => {
  console.error("fatal:", e);
  process.exit(1);
});
