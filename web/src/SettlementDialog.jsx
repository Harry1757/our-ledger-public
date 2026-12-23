import React, { useState } from "react";
import { SettlementDetails } from "./Settlement.jsx";
import { verifySettlementSaved } from "./settlement.js";
import { Modal } from "./shared/Controls.jsx";
import { api } from "./api.js";
export function SettlementDialog({
  info,
  session,
  month,
  onMonth,
  onClose,
  notify,
}) {
  const { snapshot, loading, demo } = session;
  const [settlementTarget, setSettlementTarget] = useState(null),
    [settlementBusy, setSettlementBusy] = useState(false),
    [settlementError, setSettlementError] = useState("");
  async function copySettlement(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      notify(label + " 복사했어요.");
    } catch {
      notify("복사하지 못했어요. 내용을 직접 선택해 복사해 주세요.");
    }
  }
  async function completeSettlement() {
    if (settlementBusy || !settlementTarget || !snapshot || demo) return;
    const target = settlementTarget;
    setSettlementBusy(true);
    setSettlementError("");
    try {
      const saved = await api("ledger", {
        method: "POST",
        body: JSON.stringify({
          action: "settle",
          webSession: snapshot.webSession,
          entry: {
            month: target.month,
            revision: target.revision,
            memberID: target.memberID,
            requestID: target.requestID,
          },
        }),
      });
      verifySettlementSaved(saved, target);
      if (!session.isCurrent()) return;
      onClose();
      session.reload();
      notify("정산 완료를 기록했어요.");
    } catch (e) {
      if (!session.isCurrent()) return;
      if (e.status === 401 || e.status === 409) {
        session.expire();
        notify("연결이 변경됐어요. 다시 연결해 주세요.");
        return;
      }
      setSettlementError(e.message);
    } finally {
      if (session.isCurrent()) setSettlementBusy(false);
    }
  }

  return (
    <Modal
      title="생활비 정산"
      className="settlement-dialog"
      busy={settlementBusy}
      onClose={onClose}
    >
      <SettlementDetails
        snapshot={snapshot}
        info={info}
        month={month}
        loading={loading}
        target={settlementTarget}
        busy={settlementBusy}
        error={settlementError}
        demo={demo}
        onSelect={(t) => {
          setSettlementError("");
          setSettlementTarget({ ...t, requestID: crypto.randomUUID() });
        }}
        onBack={() => {
          setSettlementTarget(null);
          setSettlementError("");
        }}
        onComplete={completeSettlement}
        onCopy={copySettlement}
        onMonth={(m) => {
          onClose();
          onMonth(m);
        }}
        onRefresh={() => {
          setSettlementTarget(null);
          setSettlementError("");
          session.reload();
        }}
      />
    </Modal>
  );
}
