import React from "react";
import { Plus, LockKeyhole, UsersRound, LogOut } from "lucide-react";

export default function Settings({ snapshot, memberName, demo, setModal }) {
  return (
    <section className="settings-panel">
      <h2>내 가계부</h2>
      <div className="setting-row">
        <span className="setting-icon">
          <UsersRound size={21} />
        </span>
        <div>
          <strong>{snapshot.household.name}</strong>
          <p>
            {snapshot.household.mode === "pool"
              ? "돈을 모아서 함께 사용해요"
              : "각자 결제하고 생활비를 정산해요"}
          </p>
        </div>
        <span className="pill">{snapshot.members.length}명</span>
      </div>
      <div className="setting-row">
        <span className="setting-icon">
          <LockKeyhole size={21} />
        </span>
        <div>
          <strong>{memberName(snapshot.me)}</strong>
          <p>이 PC는 내 아이폰과 같은 사람으로 연결돼 있어요.</p>
        </div>
      </div>
      <div className="section-heading settings-categories">
        <h2>카테고리</h2>
        <button className="text-button" onClick={() => setModal("category")}>
          <Plus size={17} /> 추가
        </button>
      </div>
      <div className="category-chips">
        {snapshot.categories.map((c) => (
          <span key={c.id}>{c.name}</span>
        ))}
      </div>
      <div className="setting-row disconnect">
        <div>
          <strong>PC 연결 해제</strong>
          <p>아이폰과 가계부 기록은 그대로 유지돼요.</p>
        </div>
        <button className="secondary" onClick={() => setModal("logout")}>
          <LogOut size={16} /> {demo ? "체험 끝내기" : "연결 해제"}
        </button>
      </div>
    </section>
  );
}
