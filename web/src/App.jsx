import MonthlySummary from "./MonthlySummary.jsx";
import Settings from "./Settings.jsx";
import React, { useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Settings2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  LockKeyhole,
  UsersRound,
  RefreshCw,
  ShoppingBasket,
  Coffee,
  Utensils,
  Bus,
  HeartPulse,
  CheckCircle2,
} from "lucide-react";
import { scopeEntries, shiftMonth, today, won } from "./data.js";
import { useLedgerSession } from "./session/useLedgerSession.js";
import Welcome from "./session/Welcome.jsx";
import LogoutDialog from "./session/LogoutDialog.jsx";
import { Segments } from "./shared/Controls.jsx";
import { useEntryEditor } from "./entries/useEntryEditor.js";
import { EntryPanel, DeleteDialog } from "./entries/EntryPanel.jsx";
import { SettlementShortcut } from "./Settlement.jsx";
import { settlementInfo } from "./settlement.js";
import { SettlementDialog } from "./SettlementDialog.jsx";
import CategoryModal from "./CategoryModal.jsx";
import Records from "./Records.jsx";
import Stats from "./Stats.jsx";
import Calendar from "./Calendar.jsx";
const icons = {
  food: Utensils,
  cafe: Coffee,
  living: ShoppingBasket,
  travel: Bus,
  health: HeartPulse,
};
const navItems = [
  { id: "ledger", title: "가계부", icon: BookOpen },
  { id: "calendar", title: "달력", icon: CalendarDays },
  { id: "stats", title: "통계", icon: ChartNoAxesColumnIncreasing },
  { id: "settings", title: "설정", icon: Settings2 },
];

export default function App() {
  const [month, setMonth] = useState(today().slice(0, 7));
  const session = useLedgerSession(month);
  if (!session.demo && !session.connected) return <Welcome session={session} />;
  return (
    <Workspace
      key={session.generation}
      session={session}
      month={month}
      setMonth={setMonth}
    />
  );
}

function Workspace({ session, month, setMonth }) {
  const { snapshot, demo, loading, error } = session;
  const [modal, setModal] = useState(null);
  const [page, setPage] = useState("ledger");
  const [toast, setToast] = useState(""),
    [query, setQuery] = useState(""),
    [kindFilter, setKindFilter] = useState("all"),
    [dayFilter, setDayFilter] = useState("");
  const [scope, setScope] = useState(() =>
    localStorage.getItem("ledger-scope") === "personal" ? "personal" : "shared",
  );
  useEffect(() => {
    localStorage.setItem("ledger-scope", scope);
    setDayFilter("");
  }, [scope]);
  useEffect(() => {
    setDayFilter("");
  }, [month]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  function closeModal() {
    setModal(null);
  }
  function onSaved(entry) {
    setScope(entry.scope);
    setMonth(entry.day.slice(0, 7));
    setDayFilter("");
    setQuery("");
    setKindFilter("all");
  }
  const editor = useEntryEditor({
    session,
    month,
    scope,
    dayFilter,
    onSaved,
    onClose: closeModal,
    notify: setToast,
  });
  const { newEntry, editing, editEntry } = editor;
  const memberName = (id) =>
    id === "fund"
      ? "공동자금"
      : snapshot?.members.find((m) => m.id === id)?.name || "나";
  const categoryName = (id) =>
    snapshot?.categories.find((c) => c.id === id)?.name || "미분류";
  const all = snapshot ? scopeEntries(snapshot, scope) : [];
  const settlement =
    snapshot && scope === "shared" ? settlementInfo(snapshot, month) : null;
  const rows = all.filter(
    (e) =>
      (!dayFilter || e.day === dayFilter) &&
      (kindFilter === "all" ||
        (kindFilter === "income"
          ? ["income", "deposit"].includes(e.kind)
          : ["expense", "refund"].includes(e.kind))) &&
      [
        e.note,
        categoryName(e.category),
        memberName(e.payer),
        String(e.amount),
        won(e.amount),
      ].some((v) => v.toLowerCase().includes(query.toLowerCase())),
  );
  function categoryIcon(id) {
    const name = categoryName(id);
    return (
      icons[id] ||
      (name.includes("식")
        ? Utensils
        : name.includes("카페")
          ? Coffee
          : name.includes("교통")
            ? Bus
            : name.includes("건강")
              ? HeartPulse
              : ShoppingBasket)
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("ledger");
          }}
        >
          <span className="brand-mark">
            <BookOpen size={22} />
          </span>
          <strong>우리 가계부</strong>
        </a>
        <div className="household-label">
          {snapshot?.household.name || "내 가계부"}
        </div>
        <nav aria-label="주 메뉴">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={page === item.id ? "nav-item active" : "nav-item"}
              aria-current={page === item.id ? "page" : undefined}
              aria-label={item.title}
              onClick={() => {
                setPage(item.id);
                setDayFilter("");
              }}
            >
              <item.icon size={20} />
              <span>{item.title}</span>
              {item.id === "ledger" && <kbd>N</kbd>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="connection-state">
            <span />
            {demo ? "체험 가계부" : "아이폰과 함께 기록 중"}
          </div>
          <p>
            {demo
              ? "체험 기록은 실제 가계부에 저장되지 않아요."
              : "공용 내역만 상대방과 공유돼요."}
          </p>
          <button className="profile" onClick={() => setPage("settings")}>
            <span className="avatar">
              {demo ? "나" : memberName(snapshot?.me).slice(0, 1)}
            </span>
            <span>
              <strong>{demo ? "체험 사용자" : memberName(snapshot?.me)}</strong>
              <small>{demo ? "연결 없이 둘러보기" : "내 가계부"}</small>
            </span>
            <Settings2 size={17} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="scope-switch">
            <Segments
              label="조회 범위"
              value={scope}
              onChange={setScope}
              choices={[
                { value: "shared", label: "공용", icon: UsersRound },
                { value: "personal", label: "개인", icon: LockKeyhole },
              ]}
            />
            <span className="scope-caption">
              {scope === "shared" ? "함께 쓰는 생활비" : "나만 보는 개인 기록"}
            </span>
          </div>
          <div className="top-actions">
            {demo && <span className="demo-badge">체험 중</span>}
            <button
              className="icon-button"
              aria-label="새로고침"
              disabled={loading}
              onClick={session.reload}
            >
              <RefreshCw size={18} className={loading ? "spin" : ""} />
            </button>
            <button className="secondary compact" onClick={newEntry}>
              <Plus size={17} /> 기록하기
            </button>
          </div>
        </header>
        <main className="main-grid">
          <div className="main-content">
            <div className="page-heading">
              <div>
                <h1>
                  {page === "settings" ? (
                    "설정"
                  ) : page === "stats" ? (
                    "통계"
                  ) : (
                    <>
                      <span>{Number(month.slice(0, 4))}년</span>{" "}
                      {Number(month.slice(5))}월
                    </>
                  )}
                </h1>
                {page === "stats" && (
                  <p className="stats-month">
                    {Number(month.slice(0, 4))}년 {Number(month.slice(5))}월
                  </p>
                )}
              </div>
              {page !== "settings" && (
                <div className="month-nav">
                  <button
                    className="icon-button"
                    aria-label="이전 달"
                    onClick={() => setMonth((m) => shiftMonth(m, -1))}
                    disabled={loading || month === "0001-01"}
                  >
                    <ChevronLeft size={21} />
                  </button>
                  <button
                    className="text-button month-today"
                    onClick={() => setMonth(today().slice(0, 7))}
                  >
                    이번 달
                  </button>
                  <button
                    className="icon-button"
                    aria-label="다음 달"
                    onClick={() => setMonth((m) => shiftMonth(m, 1))}
                    disabled={loading || month === "9999-12"}
                  >
                    <ChevronRight size={21} />
                  </button>
                </div>
              )}
            </div>
            {error && (
              <div className="error-panel" role="alert">
                {error}
                <button onClick={session.reload}>다시 시도</button>
              </div>
            )}
            {loading && !snapshot ? (
              <div className="loading-area" role="status">
                <RefreshCw className="spin" size={22} />
                <span>가계부를 불러오고 있어요</span>
              </div>
            ) : (
              snapshot && (
                <>
                  {page !== "settings" && (
                    <MonthlySummary
                      scope={scope}
                      snapshot={snapshot}
                      entries={all}
                    />
                  )}
                  {scope === "shared" && page !== "settings" && (
                    <SettlementShortcut
                      info={settlement}
                      me={snapshot.me}
                      loading={loading}
                      onOpen={() => {
                        setModal("settlement");
                      }}
                    />
                  )}
                  {page === "ledger" && (
                    <section className="records-section">
                      <div className="section-heading">
                        <h2>
                          거래 내역 <span>{rows.length}</span>
                        </h2>
                        <button
                          className="text-button"
                          onClick={() => setPage("calendar")}
                        >
                          <CalendarDays size={16} /> 달력으로 보기
                        </button>
                      </div>
                      <div className="record-tools">
                        <div className="search-field">
                          <Search size={18} />
                          <input
                            id="record-search"
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="내용, 분류, 결제자 검색"
                            aria-label="거래 검색"
                          />
                          <kbd>⌘ K</kbd>
                        </div>
                        <select
                          value={kindFilter}
                          onChange={(e) => setKindFilter(e.target.value)}
                          aria-label="거래 종류 필터"
                        >
                          <option value="all">전체 내역</option>
                          <option value="expense">지출</option>
                          <option value="income">수입</option>
                        </select>
                      </div>
                      <Records
                        rows={rows}
                        me={snapshot.me}
                        categoryName={categoryName}
                        memberName={memberName}
                        iconFor={categoryIcon}
                        onEdit={editEntry}
                        selectedID={editing?.id}
                      />
                    </section>
                  )}
                  {page === "calendar" && (
                    <section className="records-section">
                      <div className="section-heading">
                        <h2>거래 달력</h2>
                        <span className="calendar-legend">
                          <i /> 지출 <i /> 수입
                        </span>
                      </div>
                      <Calendar
                        month={month}
                        entries={all}
                        selected={dayFilter}
                        onSelect={(d) => setDayFilter(dayFilter === d ? "" : d)}
                      />
                      <div className="section-heading day-heading">
                        <h2>
                          {dayFilter
                            ? `${Number(dayFilter.slice(-2))}일 기록`
                            : "이번 달 기록"}{" "}
                          <span>{rows.length}</span>
                        </h2>
                        {dayFilter && (
                          <button
                            className="text-button"
                            onClick={() => setDayFilter("")}
                          >
                            월 전체 보기
                          </button>
                        )}
                      </div>
                      <Records
                        rows={rows}
                        me={snapshot.me}
                        categoryName={categoryName}
                        memberName={memberName}
                        iconFor={categoryIcon}
                        onEdit={editEntry}
                        selectedID={editing?.id}
                      />
                    </section>
                  )}
                  {page === "stats" && (
                    <Stats
                      entries={all}
                      snapshot={snapshot}
                      scope={scope}
                      categoryName={categoryName}
                      iconFor={categoryIcon}
                    />
                  )}
                  {page === "settings" && (
                    <Settings
                      snapshot={snapshot}
                      memberName={memberName}
                      demo={demo}
                      setModal={setModal}
                    />
                  )}
                </>
              )
            )}
          </div>

          <EntryPanel
            editor={editor}
            snapshot={snapshot}
            categoryName={categoryName}
            onDelete={() => setModal("delete")}
          />
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {toast}
        </div>
      )}

      {modal === "settlement" && snapshot && settlement && (
        <SettlementDialog
          info={settlement}
          session={session}
          month={month}
          onMonth={setMonth}
          onClose={closeModal}
          notify={setToast}
        />
      )}
      {modal === "delete" && (
        <DeleteDialog editor={editor} onClose={closeModal} />
      )}
      {modal === "logout" && (
        <LogoutDialog session={session} onClose={closeModal} />
      )}
      {modal === "category" && (
        <CategoryModal
          onClose={closeModal}
          onSave={async (name, keywords) => {
            await session.addCategory(name, keywords);
            setToast("카테고리를 추가했어요.");
          }}
        />
      )}
    </div>
  );
}
