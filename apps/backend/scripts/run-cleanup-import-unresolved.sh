#!/usr/bin/env bash
set -euo pipefail
set -a
source /root/.openclaw/workspace/cargo/.env.backend
set +a
cd /root/.openclaw/workspace/cargo/apps/backend
node scripts/cleanup-import-unresolved.js
