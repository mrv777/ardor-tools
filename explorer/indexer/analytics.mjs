const EPOCH = Date.UTC(2018, 0, 1);
export const dayOf = (ts) => new Date(EPOCH + ts * 1000).toISOString().slice(0, 10);

export function contribution(block) {
  const accounts = new Set(block.generatorRS ? [block.generatorRS] : []);
  let tx = 0;
  for (const item of block.transactions ?? []) {
    const children = item.attachment?.childTransactionFullHashes;
    tx += item.type === -1 && Array.isArray(children) ? children.length : 1;
    if (item.senderRS) accounts.add(item.senderRS);
    if (item.recipientRS) accounts.add(item.recipientRS);
  }
  return { id: block.block, tx, accounts: [...accounts] };
}

export async function writeAccounts(day, accounts, dailyAcct) {
  if (!accounts.length) return;
  await dailyAcct.bulkWrite(accounts.map((acct) => ({
    updateOne: {
      filter: { _id: `${day}|${acct}` },
      update: { $set: { day, acct } },
      upsert: true,
    },
  })), { ordered: false });
}

/** A retry replaces this height's contribution instead of incrementing it twice. */
export async function commitBlock(block, { daily, dailyAcct, state }) {
  const day = dayOf(block.timestamp);
  const value = contribution(block);
  await daily.updateOne({ _id: day }, [
    { $set: { blocks: { $ifNull: ["$blocks", {}] } } },
    { $set: { [`blocks.${block.height}`]: { $literal: { id: value.id, tx: value.tx } } } },
    { $set: { tx: { $sum: { $map: {
      input: { $objectToArray: "$blocks" }, as: "entry", in: "$$entry.v.tx",
    } } } } },
  ], { upsert: true });
  // Never advance the durable cursor past a failed/partial account write.
  await writeAccounts(day, value.accounts, dailyAcct);
  const cursor = {
    _id: "cursor", schemaVersion: 2, lastHeight: block.height, lastBlock: block.block,
  };
  await state.replaceOne({ _id: "cursor" }, cursor, { upsert: true });
  return cursor;
}

/** Replace whole days from verified canonical blocks, also removing orphan accounts. */
export async function replaceDays(blocks, days, { daily, dailyAcct }) {
  for (const day of days) {
    const entries = blocks.filter((block) => dayOf(block.timestamp) === day);
    const values = Object.fromEntries(entries.map((block) => [block.height, contribution(block)]));
    const accounts = [...new Set(Object.values(values).flatMap((value) => value.accounts))];
    await daily.replaceOne({ _id: day }, {
      _id: day, blocks: Object.fromEntries(Object.entries(values)
        .map(([height, value]) => [height, { id: value.id, tx: value.tx }])),
      tx: Object.values(values).reduce((sum, value) => sum + value.tx, 0),
    }, { upsert: true });
    await writeAccounts(day, accounts, dailyAcct);
    await dailyAcct.deleteMany({ day, acct: { $nin: accounts } });
  }
}

/** Reject a moving/reorganized history window before publishing any of it. */
export function verifyHistory(blocks, anchor) {
  const sorted = [...new Map(blocks.map((b) => [b.height, b])).values()]
    .sort((a, b) => a.height - b.height);
  const last = sorted.at(-1);
  if (!last || last.height !== anchor.height || last.block !== anchor.block) {
    throw new Error("history anchor changed; retrying");
  }
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].height !== sorted[i - 1].height + 1 ||
        sorted[i].previousBlock !== sorted[i - 1].block) {
      throw new Error("history is not contiguous; retrying");
    }
  }
  return sorted;
}
