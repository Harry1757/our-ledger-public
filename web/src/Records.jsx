import React from "react";
import { BookOpen, ChevronRight, LockKeyhole } from "lucide-react";
import { totals, won } from "./data.js";
export default function Records({
  rows,
  me,
  categoryName,
  memberName,
  iconFor,
  onEdit,
  selectedID,
}) {
  if (!rows.length)
    return (
      <div className="empty">
        <BookOpen size={30} />
        <h3>아직 기록이 없어요</h3>
        <p>
          오른쪽에서 첫 기록을 남겨보세요.
          <br />
          검색 중이라면 다른 단어로 찾아보세요.
        </p>
      </div>
    );
  const groups = Object.groupBy(
    [...rows].sort((a, b) => b.day.localeCompare(a.day)),
    (e) => e.day,
  );
  return (
    <div className="record-list">
      {Object.entries(groups).map(([day, entries]) => (
        <section key={day} className="day-group">
          <div className="day-group-title">
            <h3>
              {Number(day.slice(5, 7))}월 {Number(day.slice(-2))}일{" "}
              <span>
                {new Intl.DateTimeFormat("ko", { weekday: "short" }).format(
                  new Date(day + "T12:00:00"),
                )}
                요일
              </span>
            </h3>
            <span>지출 {won(totals(entries).expense)}원</span>
          </div>
          {entries.map((entry) => {
            const Icon = iconFor(entry.category),
              income = ["income", "deposit", "refund"].includes(entry.kind),
              payerRole =
                entry.payer === "fund"
                  ? "fund"
                  : entry.payer === me
                    ? "me"
                    : "other",
              payerLabel =
                payerRole === "fund"
                  ? "공동자금"
                  : payerRole === "me"
                    ? "나"
                    : memberName(entry.payer);
            return (
              <button
                className={
                  "record-row " +
                  (selectedID === entry.id ? "record-selected" : "")
                }
                key={entry.id}
                onClick={() => onEdit(entry)}
              >
                <span
                  className={"category-icon " + (income ? "income-icon" : "")}
                >
                  <Icon size={21} />
                </span>
                <span className="record-description">
                  <strong>{entry.note}</strong>
                  <small>
                    {categoryName(entry.category)}
                    <span
                      className={"payer-badge payer-" + payerRole}
                      title={memberName(entry.payer)}
                      aria-label={
                        (income ? "받은 사람: " : "결제자: ") +
                        (payerRole === "me" ? "나 · " : "") +
                        memberName(entry.payer)
                      }
                    >
                      {payerLabel}
                    </span>
                    {entry.settlement && <LockKeyhole size={12} />}
                  </small>
                </span>
                <span className={"record-amount " + (income ? "income" : "")}>
                  {income ? "+" : "−"}
                  {won(entry.amount)}
                  <small>원</small>
                </span>
                <ChevronRight size={16} className="record-chevron" />
              </button>
            );
          })}
        </section>
      ))}
    </div>
  );
}
