import React from "react";
import {
  Plus,
  X,
  LockKeyhole,
  UsersRound,
  RefreshCw,
  Check,
  Pencil,
  Trash2,
} from "lucide-react";
import { won } from "../data.js";
import { Modal, Segments } from "../shared/Controls.jsx";
export function EntryPanel({ editor, snapshot, categoryName, onDelete }) {
  const {
    editing,
    draft,
    saving,
    saveError,
    amountRef,
    noteRef,
    automatic,
    restriction,
    newEntry,
    changeDraft,
    saveEntry,
  } = editor;
  return (
    <aside className="entry-pane" aria-label="기록 입력">
      <div className="entry-title">
        <span className="entry-symbol">
          {editing ? <Pencil size={20} /> : <Plus size={22} />}
        </span>
        <h2>{editing ? "기록 수정" : "빠르게 기록하기"}</h2>
        {editing && (
          <button
            className="icon-button"
            aria-label="수정 취소"
            onClick={newEntry}
            disabled={saving}
          >
            <X size={18} />
          </button>
        )}
      </div>
      {draft && snapshot ? (
        <form
          onSubmit={saveEntry}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229)
            )
              e.preventDefault();
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              e.currentTarget.requestSubmit();
            }
          }}
        >
          <fieldset disabled={saving || !!restriction}>
            <Segments
              label="거래 종류"
              value={draft.kind}
              onChange={(kind) => changeDraft({ kind })}
              choices={
                ["refund", "deposit"].includes(editing?.kind)
                  ? [
                      {
                        value: editing.kind,
                        label:
                          editing.kind === "refund"
                            ? "기존 환불"
                            : "공동자금 입금",
                      },
                    ]
                  : [
                      { value: "expense", label: "지출" },
                      { value: "income", label: "수입" },
                    ]
              }
            />
            <div className="amount-field">
              <label htmlFor="entry-amount">금액</label>
              <div>
                <input
                  ref={amountRef}
                  id="entry-amount"
                  inputMode="numeric"
                  autoComplete="off"
                  value={draft.amount}
                  placeholder="0"
                  maxLength={18}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    changeDraft({ amount: raw ? won(Number(raw)) : "" });
                  }}
                  required
                />
                <span>원</span>
              </div>
            </div>
            <label className="input-label" htmlFor="entry-note">
              {draft.kind === "income" ? "어떤 수입인가요?" : "어디에 썼나요?"}
            </label>
            <div className="note-field">
              <input
                ref={noteRef}
                id="entry-note"
                value={draft.note}
                onChange={(e) => changeDraft({ note: e.target.value })}
                maxLength={120}
                autoComplete="off"
                placeholder={
                  draft.kind === "income"
                    ? "예: 이번 달 생활비"
                    : "예: 점심, 장보기, 커피"
                }
                required
              />
              {draft.note && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label="내용 모두 지우기"
                  onClick={() => {
                    changeDraft({ note: "" });
                    noteRef.current?.focus();
                  }}
                >
                  <X size={17} />
                </button>
              )}
            </div>
            <div className="scope-entry">
              <label className="input-label">누구를 위한 기록인가요?</label>
              <Segments
                label="기록 공개 범위"
                value={draft.scope}
                onChange={(value) =>
                  changeDraft({
                    scope: value,
                    ...(value === "personal"
                      ? { payer: snapshot.me, funding: "personal" }
                      : {}),
                  })
                }
                choices={[
                  { value: "shared", label: "공용", icon: UsersRound },
                  { value: "personal", label: "개인", icon: LockKeyhole },
                ]}
              />
              <p>
                {draft.scope === "shared"
                  ? "상대방과 함께 보는 기록이에요."
                  : "나만 볼 수 있는 기록이에요."}
              </p>
            </div>
            <div className="form-details">
              <label>
                날짜
                <input
                  type="date"
                  value={draft.day}
                  onChange={(e) => changeDraft({ day: e.target.value })}
                  required
                />
              </label>
              <label>
                카테고리
                <select
                  value={draft.category}
                  onChange={(e) => changeDraft({ category: e.target.value })}
                >
                  <option value="">
                    자동 분류
                    {automatic ? " · " + categoryName(automatic) : ""}
                  </option>
                  {snapshot.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {draft.kind === "income" ? "받은 사람" : "결제한 사람"}
                <select
                  value={draft.scope === "personal" ? snapshot.me : draft.payer}
                  onChange={(e) => changeDraft({ payer: e.target.value })}
                  disabled={draft.scope === "personal"}
                >
                  {snapshot.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id === snapshot.me ? "나 · " : ""}
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              {snapshot.household.mode === "pool" &&
                draft.scope === "shared" && (
                  <label>
                    {draft.kind === "income" ? "받은 계좌" : "결제한 돈"}
                    <select
                      value={draft.funding}
                      onChange={(e) => changeDraft({ funding: e.target.value })}
                    >
                      <option value="personal">개인 돈</option>
                      <option value="fund">공동자금</option>
                    </select>
                  </label>
                )}
            </div>
            <button
              className="primary full save-button"
              type="submit"
              disabled={
                saving ||
                !draft.note.trim() ||
                !Number(draft.amount.replace(/,/g, ""))
              }
            >
              {saving ? (
                <RefreshCw size={18} className="spin" />
              ) : (
                <Check size={18} />
              )}{" "}
              {saving ? "저장하는 중…" : editing ? "수정 저장하기" : "기록하기"}
              <kbd>↵</kbd>
            </button>
          </fieldset>
          {restriction && (
            <p className="form-info">
              <LockKeyhole size={16} />
              {restriction}
            </p>
          )}
          {saveError && (
            <p className="form-error" role="alert">
              {saveError}
            </p>
          )}
          {editing && !restriction && (
            <button
              type="button"
              className="delete-entry text-button"
              onClick={onDelete}
              disabled={saving}
            >
              <Trash2 size={15} /> 이 기록 삭제
            </button>
          )}
          {!editing && (
            <p className="entry-tip">
              저장 후 바로 다음 기록을 입력할 수 있어요.
            </p>
          )}
        </form>
      ) : (
        <div className="entry-placeholder">
          가계부를 불러오면 기록할 수 있어요.
        </div>
      )}
    </aside>
  );
}
export function DeleteDialog({ editor, onClose }) {
  const { editing, saving, deleteEntry } = editor;
  return (
    <Modal title="이 기록을 삭제할까요?" onClose={onClose}>
      <p className="modal-copy">
        {editing?.note}
        <br />
        <strong>{won(editing?.amount)}원</strong>
      </p>
      <p className="modal-copy">삭제하면 가계부에서 제외돼요.</p>
      <div className="modal-actions">
        <button
          className="secondary"
          data-initial-focus
          onClick={onClose}
          disabled={saving}
        >
          유지하기
        </button>
        <button className="danger" onClick={deleteEntry} disabled={saving}>
          {saving ? "삭제 중…" : "삭제하기"}
        </button>
      </div>
    </Modal>
  );
}
