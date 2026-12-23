import React from "react";
import { BookOpen, ChartNoAxesColumnIncreasing } from "lucide-react";
import { categoryBreakdown, won } from "./data.js";
export default function Stats({
  entries,
  snapshot,
  scope,
  categoryName,
  iconFor,
}) {
  const groups = categoryBreakdown(snapshot.categories, entries);
  return (
    <section className="stats-panel">
      <h2>어디에 많이 썼을까요?</h2>
      <p className="section-subtitle">
        {scope === "shared" ? "공용" : "개인"} 지출을 카테고리별로 살펴봐요.
      </p>
      {groups.length ? (
        <>
          <div className="category-stack" aria-label="카테고리별 비중">
            {groups
              .filter((g) => g.total > 0)
              .map((g, i) => (
                <span
                  key={g.id}
                  title={g.name}
                  style={{
                    flex: g.total,
                    background: [
                      "#ed600a",
                      "#ff9d50",
                      "#ffc18b",
                      "#ffdcb9",
                      "#f7eadd",
                    ][i % 5],
                  }}
                />
              ))}
          </div>
          <div className="stats-categories">
            {groups.map((g) => {
              const Icon = iconFor(g.id);
              return (
                <div className="stats-category" key={g.id}>
                  <span className="category-icon">
                    <Icon size={20} />
                  </span>
                  <span>
                    <strong>{g.name}</strong>
                    <small>
                      {g.percent === null ? "환불" : g.percent + "%"}
                    </small>
                  </span>
                  <b className={g.total < 0 ? "income" : ""}>
                    {won(g.total)}원
                  </b>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="empty">
          <ChartNoAxesColumnIncreasing size={32} />
          <h3>첫 기록이 통계의 시작이에요</h3>
          <p>지출을 기록하면 분류별 흐름을 보여드려요.</p>
        </div>
      )}
      <div className="stats-insight">
        <span>
          <BookOpen size={19} />
        </span>
        <p>
          이번 달 <strong>{entries.length}건</strong>을 기록했어요.
          <br />
          {scope === "shared"
            ? "함께 쓴 돈을 차근차근 모아보고 있어요."
            : "나의 소비 습관을 조금씩 알아가고 있어요."}
        </p>
      </div>
    </section>
  );
}
