import React, { useState } from "react";
import { Modal } from "./shared/Controls.jsx";
export default function CategoryModal({ onSave, onClose }) {
  const [name, setName] = useState(""),
    [keywords, setKeywords] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Modal title="카테고리 추가" onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          try {
            await onSave(name.trim(), keywords);
            onClose();
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="input-label" htmlFor="category-name">
          이름
        </label>
        <input
          id="category-name"
          className="standard-input"
          data-initial-focus
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={30}
        />
        <label className="input-label" htmlFor="category-keywords">
          자동 분류할 단어
        </label>
        <input
          id="category-keywords"
          className="standard-input"
          value={keywords}
          onChange={(e) => setKeywords(e.target.value)}
          placeholder="예: 약, 병원, 비타민"
          maxLength={300}
        />
        <p className="modal-copy">쉼표로 구분해요. 비워두어도 괜찮아요.</p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary full" disabled={busy || !name.trim()}>
          {busy ? "추가하는 중…" : "추가하기"}
        </button>
      </form>
    </Modal>
  );
}
