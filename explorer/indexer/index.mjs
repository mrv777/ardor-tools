/**
 * Ardor balance / activity indexer.
 *
 * Follows the chain forward over the stable HTTP API and maintains, in the
 * existing Mongo `ardor` DB (collections prefixed `idx_`):
 *   - idx_accounts     per-account balances per chain  → rich list (top N)
 *   - idx_daily        per-day transaction counts        → Daily Transactions
 *   - idx_daily_acct   per-day (day,account) occurrences → Active Accounts
 *   - idx_state        the block cursor + checkpoints
 *
 * Upgrade-proof: HTTP API only, no H2/JDBC. Runs as its own pm2 process so it
 * never touches the explorer or the live markets API. Idempotent per block
 * (the cursor only advances after a block is committed), so restarts are safe.
 *
 * Known approximations (documented in the UI):
 *   - "Active accounts" is counted from parent-block participants (generators +
 *     parent-tx senders/recipients). Per-child-chain user accounts inside a
 *     ChildChainBlock are not expanded (would be an N+1 fetch per block).
 *   - The rich list converges over time as accounts are discovered from
 *     activity; it is complete for ARDR forgers immediately and fills in child
 *     balances as accounts are seen and refreshed.
 */
import { MongoClient } from "mongodb";

const NODE = (process.env.ARDOR_NODE_URL || "http://127.0.0.1:27876").replace(/\/+$/, "");
const MONGO = process.env.MONGO_URL || "mongodb://127.0.0.1:27017";
const DB = process.env.INDEXER_DB || "ardor";
const BATCH = Number(process.env.INDEXER_BATCH || 50); // blocks per cycle
const POLL_MS = Number(process.env.INDEXER_POLL_MS || 20000);
const REFRESH_PER_CYCLE = Number(process.env.INDEXER_REFRESH || 80); // balance refreshes/cycle
// Default start: only set on a fresh DB. 0 = from genesis (heavy); override via
// INDEXER_START_HEIGHT to begin near the tip for a fast, useful bootstrap.
const START_HEIGHT = process.env.INDEXER_START_HEIGHT
  ? Number(process.env.INDEXER_START_HEIGHT)
  : null;

const CHAINS = [1, 2, 4, 7, 3, 5, 6];
const DECIMALS = { 1: 8, 2: 8, 3: 4, 4: 8, 5: 8, 6: 4, 7: 8 };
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

function nqtToCoins(nqt, decimals) {
  if (nqt == null) return 0;
  const s = String(nqt).split(".")[0];
  if (!/^-?\d+$/.test(s)) return 0;
  return Number(s) / 10 ** decimals;
}

async function main() {
  const client = await MongoClient.connect(MONGO);
  const db = client.db(DB);
  const accounts = db.collection("idx_accounts");
  const daily = db.collection("idx_daily");
  const dailyAcct = db.collection("idx_daily_acct");
  const state = db.collection("idx_state");

  // indexes (idempotent)
  for (const c of CHAINS) await accounts.createIndex({ [`bc.${c}`]: -1 });
  await accounts.createIndex({ refreshedHeight: 1 });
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
        await seedGenerators(accounts);
        await refreshBalances(accounts);
        await sleep(POLL_MS);
        continue;
      }

      // getBlocks is newest-first by index with no height range, so walk by
      // height with getBlock for deterministic forward progress.
      const from = cursor.lastHeight + 1;
      const to = Math.min(tip - 1, cursor.lastHeight + BATCH);

      for (let h = from; h <= to; h++) {
        const block = await node("getBlock", { height: h, includeTransactions: true });
        await processBlock(block, { accounts, daily, dailyAcct });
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

async function processBlock(block, { accounts, daily, dailyAcct }) {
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

  // mark accounts seen (balances filled by refreshBalances)
  if (seen.size) {
    const ops = [...seen].map((acct) => ({
      updateOne: {
        filter: { _id: acct },
        update: { $set: { lastSeen: block.height }, $setOnInsert: { refreshedHeight: 0 } },
        upsert: true,
      },
    }));
    await accounts.bulkWrite(ops, { ordered: false }).catch(() => {});
  }
}

/**
 * Seed the active forger set (getNextBlockGenerators) into idx_accounts. These
 * are the largest ARDR stakers, so the ARDR rich list is meaningful right away
 * rather than only after days of passive discovery.
 */
async function seedGenerators(accounts) {
  try {
    const { generators = [] } = await node("getNextBlockGenerators", { limit: 200 });
    if (!generators.length) return;
    const ops = generators
      .filter((g) => g.accountRS)
      .map((g) => ({
        updateOne: {
          filter: { _id: g.accountRS },
          update: { $setOnInsert: { refreshedHeight: 0 }, $set: { lastSeen: g.hitTime || 1 } },
          upsert: true,
        },
      }));
    if (ops.length) await accounts.bulkWrite(ops, { ordered: false }).catch(() => {});
  } catch {
    /* ignore */
  }
}

async function refreshBalances(accounts) {
  // refresh the most-stale accounts (lowest refreshedHeight) each cycle
  const stale = await accounts
    .find({})
    .sort({ refreshedHeight: 1 })
    .limit(REFRESH_PER_CYCLE)
    .toArray();
  for (const a of stale) {
    const bal = {};
    const bc = {};
    for (const chain of CHAINS) {
      try {
        const r = await node("getBalance", { chain, account: a._id });
        if (r.balanceNQT && r.balanceNQT !== "0") {
          bal[String(chain)] = r.balanceNQT;
          bc[String(chain)] = nqtToCoins(r.balanceNQT, DECIMALS[chain]);
        }
      } catch {
        /* skip chain */
      }
    }
    // capture the self-declared on-chain account name (if any) for labeling
    let name = "";
    try {
      const acc = await node("getAccount", { account: a._id });
      name = acc.name || "";
    } catch {
      /* ignore */
    }
    await accounts.updateOne(
      { _id: a._id },
      { $set: { bal, bc, name, refreshedHeight: a.lastSeen || 1, refreshedAt: new Date() } },
    );
  }
  if (stale.length) log(`refreshed ${stale.length} account balances`);
}

main().catch((e) => {
  console.error("fatal:", e);
  process.exit(1);
});
