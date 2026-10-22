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
 * (each height replaces its contribution and the cursor advances after all
 * writes), so restarts are safe.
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
import { commitBlock, dayOf, replaceDays, verifyHistory } from "./analytics.mjs";

const NODE = (process.env.ARDOR_NODE_URL || "http://127.0.0.1:27876").replace(/\/+$/, "");
const MONGO = process.env.MONGO_URL || "mongodb://127.0.0.1:27017";
const DB = process.env.INDEXER_DB || "ardor";
const BATCH = 50;
const POLL_MS = Number(process.env.INDEXER_POLL_MS || 20000);
// More than Ardor's maximum rollback window; also repairs the visible charts
// when migrating the previous increment-based indexer.
const HISTORY_DAYS = 14;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString(), ...a);

async function node(requestType, params = {}) {
  const u = new URL(`${NODE}/nxt`);
  u.searchParams.set("requestType", requestType);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  const res = await fetch(u, {
    headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${requestType}`);
  const j = await res.json();
  if (j && j.errorCode) throw new Error(`${requestType}: ${j.errorDescription || j.error}`);
  return j;
}

async function rebuild(collections) {
  const days = Array.from({ length: HISTORY_DAYS }, (_, i) =>
    new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  const oldestDay = days.at(-1);
  const blocks = [];
  let anchor;
  // New tip blocks may shift index-based pages, creating overlap. Deduplicate
  // heights and verify the entire parent-linked chain before writing results.
  for (let firstIndex = 0; ; firstIndex += 100) {
    const page = await node("getBlocks", {
      firstIndex, lastIndex: firstIndex + 99, includeTransactions: true,
    });
    if (!page.blocks?.length) throw new Error("incomplete history during rebuild");
    anchor ??= page.blocks[0];
    blocks.push(...page.blocks.filter((b) => b.height <= anchor.height));
    if (page.blocks.some((b) => dayOf(b.timestamp) < oldestDay) ||
        page.blocks.some((b) => b.height === 0)) break;
    if (firstIndex % 2000 === 0) log(`rebuild: read ${firstIndex + page.blocks.length} blocks`);
  }
  const verified = verifyHistory(blocks, anchor);
  const currentAnchor = await node("getBlock", { height: anchor.height });
  const status = await node("getBlockchainStatus");
  if (currentAnchor.block !== anchor.block || status.isScanning || status.isDownloading) {
    throw new Error("chain changed during rebuild; retrying");
  }
  // A crash during publication leaves this marker, forcing the entire repair
  // to run again before incremental indexing can resume.
  await collections.state.updateOne({ _id: "cursor" }, {
    $set: { rebuilding: true },
  }, { upsert: true });
  await replaceDays(verified.filter((b) => dayOf(b.timestamp) >= oldestDay), days, collections);
  const cursor = {
    _id: "cursor", schemaVersion: 2, lastHeight: anchor.height, lastBlock: anchor.block,
  };
  await collections.state.replaceOne({ _id: "cursor" }, cursor, { upsert: true });
  log(`rebuilt ${HISTORY_DAYS} days through height ${cursor.lastHeight}`);
  return cursor;
}

async function main() {
  const client = await MongoClient.connect(MONGO);
  try {
    const db = client.db(DB);
    const collections = {
      daily: db.collection("idx_daily"), dailyAcct: db.collection("idx_daily_acct"),
      state: db.collection("idx_state"),
    };
    await collections.dailyAcct.createIndex({ day: 1 });
    let cursor = await collections.state.findOne({ _id: "cursor" });
    log(`indexer up — DB=${DB} cursor=${cursor?.lastHeight ?? "new"}`);
    for (;;) {
      try {
        const status = await node("getBlockchainStatus");
        if (status.isScanning || status.isDownloading) {
          await sleep(POLL_MS);
          continue;
        }
        if (cursor?.schemaVersion !== 2 || cursor.rebuilding) {
          cursor = await rebuild(collections);
        } else {
          const previous = cursor.lastHeight < status.numberOfBlocks
            ? await node("getBlock", { height: cursor.lastHeight }) : null;
          if (!previous || previous.block !== cursor.lastBlock) {
            log(`reorganization at cursor ${cursor.lastHeight}; rebuilding charts`);
            cursor = await rebuild(collections);
          }
        }
        const tip = status.numberOfBlocks - 1;
        const to = Math.min(tip, cursor.lastHeight + BATCH);
        for (let h = cursor.lastHeight + 1; h <= to; h++) {
          const block = await node("getBlock", { height: h, includeTransactions: true });
          if (block.previousBlock !== cursor.lastBlock) {
            // Persist the repair requirement before the next loop. Do not
            // publish a block from a different fork into the current totals.
            await collections.state.updateOne({ _id: "cursor" }, { $set: { rebuilding: true } });
            cursor.rebuilding = true;
            throw new Error("chain changed while indexing; rebuilding next cycle");
          }
          cursor = await commitBlock(block, collections);
        }
        if (process.env.INDEXER_ONCE === "1") return;
        await sleep(POLL_MS);
      } catch (err) {
        log("cycle error:", err.message);
        // Reload the durable cursor: a write may have succeeded just before
        // the client lost its acknowledgement. Replaying remains safe.
        cursor = await collections.state.findOne({ _id: "cursor" });
        if (process.env.INDEXER_ONCE === "1") throw err;
        await sleep(POLL_MS);
      }
    }
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error("fatal:", e);
  process.exit(1);
});
