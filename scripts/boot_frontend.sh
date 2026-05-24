#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT_DIR/.env.frontend}"

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

export PORT="${PORT:-3100}"
export API_BASE_URL="${API_BASE_URL:-http://127.0.0.1:3200/api}"
export DEFAULT_ORGANIZATION_ID="${DEFAULT_ORGANIZATION_ID:-${ORG_ID:-1be23524-a64b-4aee-a46a-fd93b0dd77c1}}"

cd "$ROOT_DIR"
echo "[boot_frontend] ROOT_DIR=$ROOT_DIR"
echo "[boot_frontend] ENV_FILE=$ENV_FILE"
echo "[boot_frontend] PORT=$PORT"
echo "[boot_frontend] API_BASE_URL=$API_BASE_URL"
echo "[boot_frontend] DEFAULT_ORGANIZATION_ID=${DEFAULT_ORGANIZATION_ID:-<unset>}"
exec node apps/frontend/server.js
