import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { commitBlock, replaceDays, verifyHistory } from "./analytics.mjs";

const sample = (height, extra = {}) => ({
  height, block: String(height + 1000), previousBlock: String(height + 999),
  timestamp: 0, generatorRS: "generator",
  transactions: [{ type: -1, senderRS: "sender", attachment: {
    childTransactionFullHashes: ["a", "b", "c"],
  } }], ...extra,
});

test("history accepts overlapping pages but rejects gaps and changed forks", () => {
  const blocks = [sample(3), sample(2), sample(2), sample(1)];
  assert.deepEqual(verifyHistory(blocks, sample(3)).map((b) => b.height), [1, 2, 3]);
  assert.throws(() => verifyHistory([sample(1), sample(3)], sample(3)), /contiguous/);
  assert.throws(() => verifyHistory([sample(1), sample(2, { previousBlock: "fork" })], sample(2)), /contiguous/);
  assert.throws(() => verifyHistory([sample(1)], sample(2)), /anchor/);
});

// Run against a disposable collection on the real deployed Mongo version.
// This exercises atomic aggregation updates rather than mocking their semantics.
test("Mongo retries, failed writes and canonical rebuilds preserve analytics", {
  skip: !process.env.INDEXER_TEST_MONGO_URL,
}, async () => {
  const client = await MongoClient.connect(process.env.INDEXER_TEST_MONGO_URL);
  const db = client.db(process.env.INDEXER_TEST_DB || "ardor");
  const prefix = `idx_test_${randomUUID().replaceAll("-", "")}`;
  const collections = {
    daily: db.collection(`${prefix}_daily`), dailyAcct: db.collection(`${prefix}_acct`),
    state: db.collection(`${prefix}_state`),
  };
  try {
    const day = "2018-01-01";
    await replaceDays([sample(1)], [day], collections);
    await collections.state.replaceOne({ _id: "cursor" }, { _id: "cursor", lastHeight: 1 }, { upsert: true });

    await assert.rejects(commitBlock(sample(2), { ...collections, dailyAcct: {
      bulkWrite: async () => { throw new Error("account write interrupted"); },
    } }), /account write/);
    assert.equal((await collections.state.findOne({ _id: "cursor" })).lastHeight, 1);
    await commitBlock(sample(2), collections);
    await commitBlock(sample(2), collections);
    assert.equal((await collections.daily.findOne({ _id: day })).tx, 6);

    await assert.rejects(commitBlock(sample(3), { ...collections, state: {
      replaceOne: async () => { throw new Error("cursor write interrupted"); },
    } }), /cursor write/);
    await commitBlock(sample(3), collections);
    assert.equal((await collections.daily.findOne({ _id: day })).tx, 9);
    assert.equal((await collections.state.findOne({ _id: "cursor" })).lastHeight, 3);

    await collections.dailyAcct.insertOne({ _id: `${day}|orphan`, day, acct: "orphan" });
    await replaceDays([sample(1), sample(2, { transactions: [] })], [day], collections);
    assert.equal((await collections.daily.findOne({ _id: day })).tx, 3);
    assert.equal(await collections.dailyAcct.countDocuments({ acct: "orphan" }), 0);
    await replaceDays([sample(1), sample(2, { transactions: [] })], [day], collections);
    assert.equal((await collections.daily.findOne({ _id: day })).tx, 3);
  } finally {
    for (const collection of Object.values(collections)) await collection.drop().catch((e) => {
      if (e.codeName !== "NamespaceNotFound") throw e;
    });
    await client.close();
  }
});
