import test from "node:test";
import assert from "node:assert/strict";
import { demoSnapshot, saveDemoEntry, removeDemoEntry, totals, scopeEntries } from "../src/data.js";
import { demoSettlement } from "../src/settlementPreview.js";
import { settlementInfo } from "../src/settlement.js";

const month = "2026-12";
const start = () => new Map([[month, demoSnapshot(month)]]);
function check(months, key, expense, due, count) {
  const snapshot = months.get(key);
  assert.equal(totals(scopeEntries(snapshot, "shared")).expense, expense);
  const info = settlementInfo(snapshot, key);
  assert.equal(info.status, "pending");
  assert.equal(info.pending.length, count);
  assert.equal(info.transfers.length, 1);
  const [transfer] = info.transfers;
  assert.equal(transfer.fromID, snapshot.me);
  assert.equal(transfer.amount, due);
  assert.equal(transfer.count, count);
}

test("shared purchases recalculate the preview and a fresh demo resets it", () => {
  const months = start();
  check(months, month, 125800, 147700, 6);
  saveDemoEntry(months, month, { ...months.get(month).entries[0], id: "extra", amount: 10000 });
  check(months, month, 135800, 142700, 7);
  check(start(), month, 125800, 147700, 6);
});

test("editing replaces a purchase once and deleting removes its contribution", () => {
  const months = start();
  const groceries = months.get(month).entries.find(e => e.note === "오늘 장보기");
  saveDemoEntry(months, month, { ...groceries, amount: 42850 });
  check(months, month, 125850, 147675, 6);
  removeDemoEntry(months, month, groceries.id);
  check(months, month, 83000, 169100, 5);
});

test("personal spending stays isolated when switching views and editing scope", () => {
  const months = start();
  const snack = { ...months.get(month).entries[0], id: "snack", note: "간식", scope: "personal", amount: 2000 };
  saveDemoEntry(months, month, snack);
  assert.equal(scopeEntries(months.get(month), "personal").length, 4);
  check(months, month, 125800, 147700, 6);
  saveDemoEntry(months, month, { ...snack, scope: "shared" });
  check(months, month, 127800, 146700, 7);
  saveDemoEntry(months, month, snack);
  removeDemoEntry(months, month, snack.id);
  check(months, month, 125800, 147700, 6);
});

test("moving a sample across years keeps both months and both samples intact", () => {
  const months = start();
  const entry = months.get(month).entries[0];
  saveDemoEntry(months, month, { ...entry, day: "2027-01-01" });
  check(months, month, 83000, 169100, 5);
  check(months, "2027-01", 168600, 126300, 7);
  saveDemoEntry(months, "2027-01", entry);
  check(months, month, 125800, 147700, 6);
  check(months, "2027-01", 125800, 147700, 6);
});

test("refunds, signed odd totals, prior settlements and ineligible entries match the ledger", () => {
  const s = demoSnapshot(month);
  const [a, b] = s.entries;
  s.entries = [
    { ...a, amount: 19, settlement: "paid" }, { ...b, amount: 2 },
    { ...b, kind: "refund", amount: 4 }, { ...a, funding: "debt" },
    { ...a, voided: true }, { ...a, day: "2026-11-01" },
  ];
  s.history = [{ month, kind: "separate", toID: a.payer, amount: 3 }];
  s.settlement = demoSettlement(s, month);
  const info = settlementInfo(s, month);
  assert.equal(info.pending.length, 2);
  assert.equal(info.transfers[0].toID, a.payer);
  assert.equal(info.transfers[0].amount, 7);
  s.entries = [{ ...a, kind: "income", amount: 5 }];
  s.history = [];
  assert.equal(demoSettlement(s, month).amount, 3);
  s.entries = [];
  assert.equal(settlementInfo({ ...s, settlement: demoSettlement(s, month) }, month).status, "empty");
  assert.equal(settlementInfo({ ...s, settlement: null }, month).status, "unavailable");
});

test("pool reimbursements use only pending personal contributions", () => {
  const s = demoSnapshot(month);
  s.household.mode = "pool";
  const [a, b] = s.entries;
  s.entries = [a, { ...b, settlement: "paid" }, { ...b, funding: "fund" }];
  s.settlement = demoSettlement(s, month);
  const { transfers } = settlementInfo(s, month);
  assert.deepEqual(transfers.map(t => [t.fromID, t.toID, t.amount]), [["fund", a.payer, a.amount]]);
});
