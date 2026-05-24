#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../../.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT_DIR/.env.backend}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[boot_backend] Missing env file: $ENV_FILE" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

export PORT="${PORT:-3200}"
export DEFAULT_ORGANIZATION_ID="${DEFAULT_ORGANIZATION_ID:-${ORG_ID:-}}"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "[boot_backend] DATABASE_URL is missing after loading $ENV_FILE" >&2
  exit 1
fi

if [[ -z "${DEFAULT_ORGANIZATION_ID:-}" ]]; then
  echo "[boot_backend] WARNING: DEFAULT_ORGANIZATION_ID is not set. Booking/payment APIs will require x-organization-id." >&2
fi

cd "$ROOT_DIR"
echo "[boot_backend] ROOT_DIR=$ROOT_DIR"
echo "[boot_backend] ENV_FILE=$ENV_FILE"
echo "[boot_backend] PORT=$PORT"
echo "[boot_backend] DEFAULT_ORGANIZATION_ID=${DEFAULT_ORGANIZATION_ID:-<unset>}"
exec node apps/backend/src/index.js
