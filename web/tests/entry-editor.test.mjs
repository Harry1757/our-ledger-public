import test from "node:test";
import assert from "node:assert/strict";
import {
  freshDraft,
  editRestriction,
  prepareEntry,
} from "../src/entries/entry.js";
import { saveRecord, deleteRecord } from "../src/entries/persistence.js";
import { demoSnapshot } from "../src/data.js";

const month = "2026-12";
const draft = {
  ...freshDraft("shared", "me", month + "-04"),
  note: "  장보기  ",
  amount: "42,800",
  payer: "partner",
  funding: "fund",
};

test("private entry cannot inherit shared payer or fund", () => {
  const { entry } = prepareEntry({ ...draft, scope: "personal" }, "me");
  assert.deepEqual(entry, {
    scope: "personal",
    kind: "expense",
    payer: "me",
    funding: "personal",
    note: "장보기",
    amount: 42800,
    day: month + "-04",
  });
  assert.equal(prepareEntry(draft, "me").entry.payer, "partner");
});
test("reject empty notes, invalid money and preserve category on edit", () => {
  for (const amount of ["", "0", "-1", "NaN", "3.4", "100,000,000,001"])
    assert.ok(prepareEntry({ ...draft, amount }, "me").error);
  assert.equal(prepareEntry({ ...draft, note: " " }, "me").field, "note");
  assert.equal(
    prepareEntry(draft, "me", { category: "saved" }, "").entry.category,
    "saved",
  );
  assert.equal(
    prepareEntry(draft, "me", { category: "saved" }, "food").entry.category,
    "food",
  );
});
test("edits and deletion share the ownership, refund and settlement rules", () => {
  const entry = { id: "target", owner: "me" },
    snapshot = { me: "me", entries: [] };
  assert.equal(editRestriction(entry, snapshot), "");
  assert.ok(editRestriction({ ...entry, owner: "other" }, snapshot));
  assert.ok(editRestriction({ ...entry, settlement: "complete" }, snapshot));
  assert.ok(
    editRestriction(entry, { ...snapshot, entries: [{ refundOf: "target" }] }),
  );
});
test("demo add, retry, edit and delete never send network writes", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => {
    throw new Error("unexpected network call");
  });
  const snapshot = demoSnapshot(month),
    months = new Map([[month, snapshot]]),
    session = { demo: true, snapshot, months };
  const count = () => months.get(month).entries.length,
    before = count();
  const entry = { ...prepareEntry(draft, snapshot.me).entry, id: "abc" };
  for (let i = 0; i < 2; i++)
    await saveRecord({ session, month, entry, automatic: "food" });
  assert.equal(count(), before + 1);
  const editing = months.get(month).entries[0];
  await saveRecord({
    session,
    month,
    editing,
    entry: { ...entry, amount: 21400 },
  });
  assert.equal(count(), before + 1);
  assert.equal(months.get(month).entries[0].amount, 21400);
  await deleteRecord({ session, month, id: "abc" });
  assert.equal(count(), before);
  assert.equal(fetch.mock.callCount(), 0);
});
test("connected entries keep their session, reuse request id, and verify returned values", async (t) => {
  const session = { demo: false, snapshot: { webSession: "test-session" } };
  const entry = { ...prepareEntry(draft, "me").entry, id: "stable" };
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "/api/ledger");
    requests.push(JSON.parse(options.body));
    if (requests.length === 1) throw new Error("network unavailable");
    return Response.json({ ...entry, amount: 1 });
  });
  await assert.rejects(saveRecord({ session, entry }), /network/);
  await assert.rejects(saveRecord({ session, entry }), /이전 요청/);
  assert.deepEqual(
    requests,
    [1, 2].map(() => ({ action: "create", webSession: "test-session", entry })),
  );
});
