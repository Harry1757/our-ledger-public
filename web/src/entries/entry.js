import { today } from "../data.js";
export const freshDraft = (scope, me, day = today()) => ({
  note: "",
  amount: "",
  kind: "expense",
  scope,
  payer: me,
  category: "",
  funding: "personal",
  day,
});

export function editRestriction(editing, snapshot) {
  if (!editing || !snapshot) return "";
  if (editing.owner !== snapshot.me) return "작성한 사람만 수정할 수 있어요.";
  if (editing.settlement) return "정산한 기록은 수정·삭제할 수 없어요.";
  if (snapshot.entries.some((e) => e.refundOf === editing.id))
    return "환불이 연결된 원래 기록은 수정할 수 없어요.";
  return "";
}

export function prepareEntry(draft, me, editing, automatic) {
  const amount = Number(draft.amount.replace(/,/g, ""));
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 100000000000)
    return { error: "금액은 1원부터 1천억 원까지 입력해 주세요." };
  if (!draft.note.trim())
    return { error: "어디에 썼는지 한 줄만 적어 주세요.", field: "note" };
  const entry = {
    amount,
    note: draft.note.trim(),
    scope: draft.scope,
    kind: draft.kind,
    payer: draft.scope === "personal" ? me : draft.payer,
    day: draft.day,
    funding: draft.scope === "personal" ? "personal" : draft.funding,
    ...(draft.category ? { category: draft.category } : {}),
  };
  if (editing && !entry.category)
    entry.category = automatic || editing.category;
  return { entry };
}
