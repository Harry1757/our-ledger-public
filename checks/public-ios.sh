#!/bin/bash
# Run only against a simulator and SQLite database created by this invocation.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d "${TMPDIR:-/tmp}/ledger-check.XXXXXXXX")
device=
server=
cleanup() {
    if [[ -n "$server" ]]; then
        kill "$server" 2>/dev/null || true
        wait "$server" 2>/dev/null || true
    fi
    if [[ -n "$device" ]]; then
        xcrun simctl shutdown "$device" >/dev/null 2>&1 || true
        xcrun simctl delete "$device" || echo "시뮬레이터 정리 실패 $device" >&2
    fi
    rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
if lsof -nP -iTCP:18817 -sTCP:LISTEN >/dev/null; then
    echo '로컬 포트 18817을 사용 중입니다. 기존 서버를 확인해 주세요.' >&2
    exit 1
fi
unset LEDGER_SETUP_CODE LEDGER_REVIEW_SETUP_CODE
python3 server/app.py --host 127.0.0.1 --port 18817 --store sqlite --db "$work/check.sqlite" &
server=$!
device=$(xcrun simctl create "OurLedger-$(basename "$work")" com.apple.CoreSimulator.SimDeviceType.iPhone-17)
echo "검사용 시뮬레이터 $device"
xcrun simctl bootstatus "$device" -b
xcrun swift checks/MixedNotice.swift "$work/mixed.png"
xcrun simctl spawn "$device" defaults write NSGlobalDomain AppleLanguages -array ko en
xcrun simctl addmedia "$device" "$work/mixed.png"
kill -0 "$server"
xcodebuild test -project OurLedger.xcodeproj -scheme OurLedger \
    -destination "platform=iOS Simulator,id=$device" -parallel-testing-enabled NO \
    -only-testing:OurLedgerUITests/FlowTests/testAmbiguousCaptureRemainsManualWhenNoticeIsMixed \
    -only-testing:OurLedgerUITests/FlowTests/testAutomationGuideAndFeatureTourStates \
    -only-testing:OurLedgerUITests/FlowTests/testFirstRunManualEntryAndNotificationInbox \
    -collect-test-diagnostics never CODE_SIGN_IDENTITY=-
