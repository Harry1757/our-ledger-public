import React from "react";
import { today, totals, expenseLabel, won } from "./data.js";
export default function Calendar({ month, entries, selected, onSelect }) {
  const [year, m] = month.split("-").map(Number),
    first = new Date(year, m - 1, 1).getDay(),
    days = new Date(year, m, 0).getDate();
  return (
    <div className="calendar">
      <div className="calendar-weekdays">
        {["일", "월", "화", "수", "목", "금", "토"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="calendar-cells">
        {Array.from({ length: first }, (_, i) => (
          <div className="calendar-blank" key={"blank" + i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = month + "-" + String(i + 1).padStart(2, "0"),
            t = totals(entries.filter((e) => e.day === day));
          return (
            <button
              className={
                "calendar-cell " +
                (selected === day ? "calendar-selected" : "") +
                (day === today() ? " calendar-today" : "")
              }
              key={day}
              aria-label={`${i + 1}일 지출 ${won(t.expense)}원 수입 ${won(t.income)}원`}
              aria-pressed={selected === day}
              onClick={() => onSelect(day)}
            >
              <span>{i + 1}</span>
              <div>
                {t.expense !== 0 && (
                  <small className={t.expense < 0 ? "income" : "expense"}>
                    {expenseLabel(t.expense)}
                  </small>
                )}
                {t.income !== 0 && (
                  <small className="income">+{won(t.income)}</small>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
