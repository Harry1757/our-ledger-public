import React from "react";
import {
  BookOpen,
  LockKeyhole,
  UsersRound,
  Check,
  Monitor,
  Smartphone,
  ArrowRight,
  Utensils,
} from "lucide-react";
export default function Welcome({ session }) {
  const {
    code,
    setCode,
    connect,
    connecting,
    connectError,
    error,
    startDemo,
  } = session;
  return (
    <main className="welcome">
      <div className="welcome-brand">
        <span className="brand-mark">
          <BookOpen size={23} />
        </span>{" "}
        우리 가계부
      </div>
      <div className="welcome-layout">
        <section className="welcome-copy">
          <div className="eyebrow">
            <Monitor size={17} /> 우리 가계부 PC
          </div>
          <h1>
            함께 쓴 돈도,
            <br />
            내가 쓴 돈도.
            <br />
            <span>편하게 기록해요.</span>
          </h1>
          <p>
            아이폰에서 보던 가계부 그대로.
            <br />
            넓은 화면과 키보드로 가볍게 정리하세요.
          </p>
          <div className="welcome-tags">
            <span>
              <UsersRound size={16} /> 공용은 함께
            </span>
            <span>
              <LockKeyhole size={16} /> 개인은 나만
            </span>
          </div>
          <div className="mini-ledger">
            <div className="mini-icon">
              <Utensils size={24} />
            </div>
            <div>
              <strong>오늘 둘이 먹은 저녁</strong>
              <small>식비 · 공용</small>
            </div>
            <b>32,000원</b>
            <span className="mini-check">
              <Check size={15} />
            </span>
          </div>
        </section>
        <section className="connect-card">
          <span className="connect-icon">
            <Smartphone size={28} />
          </span>
          <h2>내 가계부 연결하기</h2>
          <p>
            아이폰의 <strong>설정 → PC에서 기록하기</strong>에서
            <br />
            연결 코드를 받아 주세요.
          </p>
          <form onSubmit={connect}>
            <label htmlFor="connection-code">연결 코드</label>
            <input
              id="connection-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="아이폰에서 받은 코드 붙여넣기"
              autoComplete="off"
              spellCheck={false}
              maxLength={80}
              required
            />
            <small>코드는 5분 동안 한 번만 사용할 수 있어요.</small>
            {connectError && (
              <p className="form-error" role="alert">
                {connectError}
              </p>
            )}
            <button
              className="primary full"
              disabled={connecting || code.trim().length < 12}
            >
              {connecting ? "연결하는 중…" : "가계부 연결하기"}{" "}
              <ArrowRight size={18} />
            </button>
          </form>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="demo-choice">
            <span>먼저 둘러보고 싶다면</span>
            <button className="text-button" onClick={startDemo}>
              체험 가계부 열기 <ArrowRight size={15} />
            </button>
          </div>
        </section>
      </div>
      <footer>둘이 쓰는 생활비, 우리 가계부</footer>
    </main>
  );
}
