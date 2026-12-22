export function isSettlementEntry(e, month) {
  return !e.voided && e.scope === "shared" && e.day.startsWith(month) && e.funding !== "debt" &&
    (e.kind === "expense" || e.kind === "refund" || (e.kind === "income" && e.funding === "personal"));
}

// 체험 전용. server/ledger.py의 settlement_for와 같은 원 단위 분담 규칙을 쓴다.
export function demoSettlement({ entries, household, members, history }, month) {
  const kind = household.mode;
  const monthly = entries.filter(e => isSettlementEntry(e, month));
  const pending = monthly.filter(e => !e.settlement);
  const basis = kind === "separate" ? monthly : pending;
  const memberAmounts = members.map(({ id, name }) => ({
    id, name,
    amount: basis.filter(e => e.payer === id && e.funding === "personal")
      .reduce((sum, e) => sum + (e.kind === "expense" ? e.amount : -e.amount), 0),
  }));
  const preview = {
    kind, count: pending.length, memberAmounts, fromID: "", toID: "", amount: 0,
    revision: "d".repeat(64), // 체험에서는 정산 완료 요청을 보내지 않는다.
  };
  if (kind !== "separate" || members.length !== 2) return preview;

  const [first, second] = memberAmounts;
  const received = history.filter(r => r.month === month && r.kind === kind)
    .reduce((sum, r) => sum + (r.toID === first.id ? r.amount : -r.amount), 0);
  const balance = first.amount - Math.ceil((first.amount + second.amount) / 2) - received;
  return {
    ...preview,
    fromID: balance > 0 ? second.id : first.id,
    toID: balance > 0 ? first.id : second.id,
    amount: Math.abs(balance),
  };
}
