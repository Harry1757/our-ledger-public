import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
export function Segments({ value, onChange, choices, label }) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {choices.map((c) => (
        <button
          key={c.value}
          type="button"
          aria-pressed={value === c.value}
          className={value === c.value ? "selected" : ""}
          onClick={() => onChange(c.value)}
        >
          {c.icon && <c.icon size={16} />} {c.label}
        </button>
      ))}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  className = "",
  busy = false,
}) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.querySelector("[data-initial-focus]")?.setAttribute("autofocus", "");
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      onClose={onClose}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      aria-labelledby="modal-title"
    >
      <div className="modal-head">
        <h2 id="modal-title">{title}</h2>
        <button
          className="icon-button"
          aria-label="닫기"
          disabled={busy}
          onClick={() => ref.current.close()}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
