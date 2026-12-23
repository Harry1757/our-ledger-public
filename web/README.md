# 우리 가계부 PC

React·Vite와 Vercel Node Functions로 만든 PC 가계부입니다. 별도 데이터베이스를 추가하지 않고 Python API의 회원 권한·기록·정산 계산을 사용합니다.

- 공용/개인 범위, 월별 거래·검색·달력·카테고리 통계
- 작성자 권한에 따른 거래 수정·삭제, 결제자 표시
- 확인한 revision과 요청 ID를 사용하는 정산 완료
- 일회용 연결 코드로 같은 회원의 PC 세션 생성
- JavaScript에 인증 토큰을 노출하지 않는 HttpOnly 쿠키
- 실제 계정 없이 사용하는 메모리 기반 체험 모드

체험 가계부에서 공용 거래를 바꾸면 해당 월의 정산액을 브라우저에서 다시 계산합니다. 개인 거래는 정산에 포함하지 않습니다. 새로고침하면 처음 예시로 돌아갑니다. 정산 완료는 실제 가계부를 연결한 뒤에만 기록할 수 있습니다.

## 웹 코드 둘러보기

[App.jsx](src/App.jsx)에서 월별 가계부와 달력, 통계, 설정 화면을 연결합니다.

- [계정 연결과 월별 조회](src/session/useLedgerSession.js)에서 계정이 바뀌면 이전 계정의 요청과 입력 내용을 정리합니다.
- [기록 편집](src/entries/useEntryEditor.js)에서 입력을 받아 [금액과 메모를 확인](src/entries/entry.js)한 뒤 [저장](src/entries/persistence.js)합니다. 체험 기록은 브라우저 메모리에만 남습니다.
- [생활비 정산](src/SettlementDialog.jsx)에서 정산 완료를 요청하고 [서버 응답](src/settlement.js)을 확인합니다. 실패한 요청을 다시 보낼 때는 같은 요청 번호를 씁니다.

## 실행

```sh
npm ci
npm audit
npm audit --omit=dev
npm test
npm run build
LEDGER_API_URL=http://127.0.0.1:8817 npm run dev
```

전체 환경과 iOS 연결 방법: [로컬 개발](../docs/LOCAL_DEVELOPMENT.md).

이 저장소는 원래 운영 서버에 자동 연결되지 않습니다. 외부 배포 시 본인의 HTTPS API를 서버 환경변수 `LEDGER_API_URL`로 설정합니다. 토큰·가입 코드를 클라이언트 환경변수나 소스에 넣지 않습니다.
