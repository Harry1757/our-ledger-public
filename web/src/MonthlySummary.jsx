import { totals } from "./data.js";
import React from "react";
import { ArrowDownLeft } from "lucide-react";
import { won } from "./data.js";

export default function MonthlySummary({ scope, snapshot, entries }) {
  const figures = totals(entries);
  return (
    <section
      className={"summary " + (scope === "personal" ? "private-summary" : "")}
      aria-label="월 요약"
    >
      <div className="summary-main">
        <span>{scope === "shared" ? "함께 쓴 돈" : "내가 쓴 돈"}</span>
        <strong>
          {won(figures.expense)}
          <small>원</small>
        </strong>
        <p>
          {scope === "shared"
            ? `${snapshot.members.length}명이 함께 관리하는 공용 기록`
            : "개인 기록은 상대방에게 보이지 않아요"}
        </p>
      </div>
      <div className="summary-side">
        <span>
          <ArrowDownLeft size={16} /> 들어온 돈
        </span>
        <strong className="income">+{won(figures.income)}원</strong>
        <span className="summary-count">
          이번 달 기록 <b>{entries.length}건</b>
        </span>
      </div>
    </section>
  );
}
