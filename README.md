# Cargo

Inspection Operations + Payment Approval Platform.

## Structure
- `apps/frontend` — frontend app
  - `server.js` — thin HTTP entrypoint/dispatcher
  - `lib/home-page-handler.js` — home board GET handler
  - `lib/page-handlers.js` — detail page GET handlers
  - `lib/selection-actions.js` — board selection/bulk actions
  - `lib/form-actions.js` — top-level POST action dispatcher
  - `lib/board-actions.js` — board/new-case/custom-column actions
  - `lib/payment-actions.js` — payment workflow/proof actions
  - `lib/booking-case-actions.js` — booking/case/participant/work-item/payment-item actions
  - `lib/alert-actions.js` — alert mutations
- `apps/backend` — backend/API app
  - `src/index.js` — thin HTTP entrypoint
  - `src/routes.js` — route registry
  - `src/lib/router.js` — route dispatcher helpers
- `packages/shared` — shared types/utils
- `deploy` — deploy scripts/templates
- `scripts` — local/dev helper scripts
- `storage` — local file storage for imports/invoices/proofs

## Key docs
- `/root/.openclaw/workspace/CARGO_TECHNICAL_HANDOFF.md`

## Current baseline
- Domain: `cargo.io.vn`
- Frontend port: `3100`
- Backend port: `3200`
- DB: `cargo_app`
- Systemd: `cargo-frontend.service`, `cargo-backend.service`
- Local boot scripts:
  - frontend: `scripts/boot_frontend.sh`
  - backend: `apps/backend/scripts/boot_backend.sh`
- Health checks:
  - frontend: `GET /`
  - backend: `GET /api/health`
  - backend alias: `GET /health`
- Smoke test: `scripts/smoke_test.sh`
