#!/usr/bin/env bash
set -euo pipefail

FRONTEND_URL="${FRONTEND_URL:-http://127.0.0.1:3100}"
BACKEND_URL="${BACKEND_URL:-http://127.0.0.1:3200}"
ORG_ID="${DEFAULT_ORGANIZATION_ID:-${ORG_ID:-1be23524-a64b-4aee-a46a-fd93b0dd77c1}}"

pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*" >&2; exit 1; }

http_code() {
  curl -sS -o /tmp/cargo-smoke-body.$$ -w "%{http_code}" "$@"
}

assert_http_200() {
  local name="$1"; shift
  local code
  code="$(http_code "$@")"
  [[ "$code" == "200" ]] || fail "$name returned HTTP $code"
  pass "$name"
}

assert_json_field() {
  local name="$1"
  local expr="$2"
  node -e "const fs=require('fs'); const data=JSON.parse(fs.readFileSync('/tmp/cargo-smoke-body.$$','utf8')); if (!($expr)) process.exit(1);" \
    || fail "$name assertion failed: $expr"
  pass "$name assertion"
}

assert_http_200 "frontend /" "$FRONTEND_URL/"
assert_http_200 "backend /api/health" "$BACKEND_URL/api/health"
assert_json_field "backend /api/health" "data && data.data && data.data.service === 'cargo-backend'"

assert_http_200 "backend /health" "$BACKEND_URL/health"
assert_json_field "backend /health" "data && data.data && data.data.ok !== undefined"

assert_http_200 "backend /api/payment-requests" -H "x-organization-id: $ORG_ID" "$BACKEND_URL/api/payment-requests"
assert_json_field "backend /api/payment-requests" "data && Array.isArray(data.data)"

PAYMENT_ID="$(node -e "const fs=require('fs'); const data=JSON.parse(fs.readFileSync('/tmp/cargo-smoke-body.$$','utf8')); const row=(data.data||[]).find((item)=>Array.isArray(item.availableActionKeys) && item.availableActionKeys.includes('submit')); process.stdout.write(row ? row.id : '');")"

if [[ -n "$PAYMENT_ID" ]]; then
  code="$(http_code -X POST -H 'content-type: application/json' -H "x-organization-id: $ORG_ID" --data '{}' "$BACKEND_URL/api/payment-requests/$PAYMENT_ID/actions/submit")"
  [[ "$code" == "200" ]] || fail "payment submit action returned HTTP $code"
  pass "payment submit action"
else
  echo "[SKIP] payment submit action (no submit-capable draft found)"
fi

assert_http_200 "backend /api/booking-jobs" -H "x-organization-id: $ORG_ID" "$BACKEND_URL/api/booking-jobs?pageSize=20"
assert_json_field "backend /api/booking-jobs" "data && Array.isArray(data.data)"

BOOKING_ID="$(node -e "const fs=require('fs'); const data=JSON.parse(fs.readFileSync('/tmp/cargo-smoke-body.$$','utf8')); const row=(data.data||[]).find((item)=>item.bookingStatus === 'CLOSED' && Array.isArray(item.availableActionKeys) && item.availableActionKeys.includes('mark-case-completed')); process.stdout.write(row ? row.id : '');")"

if [[ -n "$BOOKING_ID" ]]; then
  assert_http_200 "backend /api/booking-jobs/:id" -H "x-organization-id: $ORG_ID" "$BACKEND_URL/api/booking-jobs/$BOOKING_ID"
  assert_json_field "backend /api/booking-jobs/:id" "data && data.data && data.data.id === '$BOOKING_ID'"

  code="$(http_code -X POST -H 'content-type: application/json' -H "x-organization-id: $ORG_ID" --data '{}' "$BACKEND_URL/api/booking-jobs/$BOOKING_ID/actions/mark-case-completed")"
  [[ "$code" == "200" ]] || fail "booking mark-case-completed action returned HTTP $code"
  pass "booking mark-case-completed action"
else
  echo "[SKIP] booking action smoke (no CLOSED booking with mark-case-completed available)"
fi

assert_http_200 "backend /api/alerts" -H "x-organization-id: $ORG_ID" "$BACKEND_URL/api/alerts?pageSize=10"
assert_json_field "backend /api/alerts" "data && Array.isArray(data.data)"
assert_http_200 "backend /api/alerts/monitoring-summary" -H "x-organization-id: $ORG_ID" "$BACKEND_URL/api/alerts/monitoring-summary"
assert_json_field "backend /api/alerts/monitoring-summary" "data && data.data && data.data.totals && typeof data.data.totals.total !== 'undefined'"

ASSIGNMENT_BOOKING_ID="$(curl -sS -H "x-organization-id: $ORG_ID" "$BACKEND_URL/api/booking-jobs?pageSize=50" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const j=JSON.parse(s); const row=(j.data||[]).find((item)=>item && item._count && item._count.assignments > 0); process.stdout.write(row ? row.id : '');})")"
if [[ -n "$ASSIGNMENT_BOOKING_ID" ]]; then
  assert_http_200 "backend /api/booking-jobs/:id/assignments" -H "x-organization-id: $ORG_ID" "$BACKEND_URL/api/booking-jobs/$ASSIGNMENT_BOOKING_ID/assignments"
  assert_json_field "backend /api/booking-jobs/:id/assignments" "data && Array.isArray(data.data)"

  ASSIGNMENT_ID="$(node -e "const fs=require('fs'); const data=JSON.parse(fs.readFileSync('/tmp/cargo-smoke-body.$$','utf8')); const row=(data.data||[]).find((item)=>item && item.id); process.stdout.write(row ? row.id : '');")"
  if [[ -n "$ASSIGNMENT_ID" ]]; then
    assert_http_200 "backend /api/assignments/:id" -H "x-organization-id: $ORG_ID" "$BACKEND_URL/api/assignments/$ASSIGNMENT_ID"
    assert_http_200 "backend /api/assignments/:id/work-logs" -H "x-organization-id: $ORG_ID" "$BACKEND_URL/api/assignments/$ASSIGNMENT_ID/work-logs"
    assert_json_field "backend /api/assignments/:id/work-logs" "data && Array.isArray(data.data)"
  else
    echo "[SKIP] assignment detail/work-log smoke (booking has no assignment rows)"
  fi
else
  echo "[SKIP] assignment smoke (no booking with assignments found)"
fi

rm -f /tmp/cargo-smoke-body.$$
