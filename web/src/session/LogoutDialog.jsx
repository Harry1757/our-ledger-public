import React from "react";
import { Modal } from "../shared/Controls.jsx";
export default function LogoutDialog({ session, onClose }) {
  const { demo, logout, setError } = session;
  return (
    <Modal
      title={demo ? "체험을 끝낼까요?" : "이 PC의 연결을 해제할까요?"}
      onClose={onClose}
    >
      <p className="modal-copy">
        {demo
          ? "체험 중 입력한 기록은 사라져요."
          : "다시 연결하려면 아이폰에서 새 코드를 받아 주세요. 기존 기록은 지워지지 않아요."}
      </p>
      <div className="modal-actions">
        <button className="secondary" data-initial-focus onClick={onClose}>
          취소
        </button>
        <button
          className="primary"
          onClick={async () => {
            try {
              await logout();
              onClose();
            } catch (e) {
              setError(e.message);
              onClose();
            }
          }}
        >
          연결 해제
        </button>
      </div>
    </Modal>
  );
}
