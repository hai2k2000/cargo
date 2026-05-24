# Route Permission Audit v1

Updated: 2026-04-11 (post route-fix + strict hardening)

## Classification legend
- **strict-protected**: route should require authenticated user context + permission check
- **internal-observe**: internal diagnostics/reporting route; may stay reachable in controlled environments, but should not be treated as business-public
- **public-health**: lightweight health endpoint; intentionally accessible without normal business permission checks
- **route-definition-mismatch**: route method registration and controller behavior do not line up cleanly; should be fixed before strict rollout hardening

## Current summary
### Public / internal exceptions
- `GET /api/health` → public-health
- `GET /health` → public-health
- `GET /api/meta/permission-rollout-report` → internal-observe

### Hardening status
- `STRICT_AUTH_MODE=1` is now enabled in backend runtime.
- Backend `DEFAULT_USER_ID` fallback has been explicitly unset at the service layer.
- Result: business routes without user context now return `401 AUTH_CONTEXT_MISSING` instead of silently passing.
- Frontend UI continues to work because per-session operator identity is now propagated via cookie-backed `x-user-id`.

### Strict-protected business routes
#### Meta / config
- `GET /api/meta/action-catalog` → `BOARD_VIEW`
- `GET /api/workspace-menu` → `BOARD_VIEW`
- `PUT /api/workspace-menu` → `WORKSPACE_MANAGE`
- `GET /api/workspace-favorites` → `BOARD_VIEW`
- `PUT /api/workspace-favorites` → `WORKSPACE_MANAGE`
- `GET /api/board-columns` → `BOARD_VIEW`
- `PATCH /api/booking-jobs/:id/custom-fields/:columnKey` → `BOOKING_EDIT`
- `GET /api/board-views` → `BOARD_VIEW`
- `POST /api/board-views` → `BOARD_MANAGE`
- `PATCH /api/board-views/:id` → `BOARD_MANAGE`
- `DELETE /api/board-views/:id` → `BOARD_MANAGE`
- `POST /api/board-views/:id` (set default) → `BOARD_MANAGE`

#### Dashboard / users / master data reads
- `GET /api/dashboard/overview` → `BOARD_VIEW`
- `GET /api/users` → `BOARD_VIEW`
- `GET /api/clients` → `BOARD_VIEW`
- `GET /api/clients/:id` → `BOARD_VIEW`
- `GET /api/clients/:id/activity` → `BOARD_VIEW`
- `GET /api/client-partners` → `BOARD_VIEW`
- `GET /api/client-partners/:id` → `BOARD_VIEW`
- `GET /api/client-locations` → `BOARD_VIEW`
- `GET /api/client-locations/:id` → `BOARD_VIEW`
- `GET /api/inspectors` → `BOARD_VIEW`
- `GET /api/inspectors/:id` → `BOARD_VIEW`
- `GET /api/inspectors/:id/rates` → `BOARD_VIEW`

#### Master data writes
- `POST /api/clients` → `MASTER_DATA_MANAGE`
- `PATCH /api/clients/:id` → `MASTER_DATA_MANAGE`
- `POST /api/clients/bulk` → `MASTER_DATA_MANAGE`
- `POST /api/client-partners` → `MASTER_DATA_MANAGE`
- `PATCH /api/client-partners/:id` → `MASTER_DATA_MANAGE`
- `POST /api/client-locations` → `MASTER_DATA_MANAGE`
- `PATCH /api/client-locations/:id` → `MASTER_DATA_MANAGE`
- `POST /api/inspectors` → `MASTER_DATA_MANAGE`
- `POST /api/inspectors/bulk` → `MASTER_DATA_MANAGE`
- `PATCH /api/inspectors/:id` → `MASTER_DATA_MANAGE`
- `POST /api/inspectors/:id/rates` → `MASTER_DATA_MANAGE`
- `PATCH /api/inspectors/:id/rates/:rateId` → `MASTER_DATA_MANAGE`
- import batch surfaces (all current routes) → `MASTER_DATA_MANAGE`

#### Booking / case ops
- `GET /api/booking-jobs` → `BOOKING_VIEW`
- `GET /api/booking-jobs/:id` → `BOOKING_VIEW`
- `POST /api/booking-jobs` → `BOOKING_EDIT`
- `PATCH /api/booking-jobs/:id` → `BOOKING_EDIT`
- `POST /api/booking-jobs/:id/actions/:action` → `BOOKING_WORKFLOW_TRANSITION`
- `GET /api/booking-jobs/:id/activity-logs` → `BOOKING_VIEW`
- `POST /api/import-batches/:id/actions/commit` → **should be `MASTER_DATA_MANAGE` or `BOOKING_EDIT` depending on ownership policy**

#### Assignments / work / evidence
- `GET /api/booking-jobs/:id/assignments` → `BOOKING_VIEW`
- `GET /api/assignments/:id` → `BOOKING_VIEW`
- `POST /api/assignments` → `BOOKING_EDIT`
- `PATCH /api/assignments/:id` → `BOOKING_EDIT`
- `POST /api/assignments/:id/actions/:action` → `BOOKING_WORKFLOW_TRANSITION`
- `GET /api/assignments/:id/activity-logs` → `BOOKING_VIEW`
- `GET /api/assignments/:id/work-logs` → `BOOKING_VIEW`
- `POST /api/work-logs` → `BOOKING_EDIT`
- `PATCH /api/work-logs/:id` → `BOOKING_EDIT`
- `GET /api/booking-documents` → `BOOKING_VIEW`
- `POST /api/booking-documents` → `BOOKING_EDIT`
- `PATCH /api/booking-documents/:id` → `BOOKING_EDIT`
- `DELETE /api/booking-documents/:id` → `BOOKING_EDIT`
- `GET /api/booking-report-assets` → `BOOKING_VIEW`
- `POST /api/booking-report-assets` → `BOOKING_EDIT`
- `PATCH /api/booking-report-assets/:id` → `BOOKING_EDIT`
- `DELETE /api/booking-report-assets/:id` → `BOOKING_EDIT`
- `GET /api/booking-jobs/:id/participants` → `BOOKING_VIEW`
- `POST /api/booking-jobs/:id/participants` → `BOOKING_EDIT`
- `PATCH /api/case-participants/:id` → `BOOKING_EDIT`
- `GET /api/booking-jobs/:id/work-items` → `BOOKING_VIEW`
- `POST /api/booking-jobs/:id/work-items` → `BOOKING_EDIT`
- `PATCH /api/case-work-items/:id` → `BOOKING_EDIT`

#### Payments / finance / approvals
- `GET /api/payment-requests` → `BOOKING_VIEW`
- `GET /api/payment-requests/:id` → `BOOKING_VIEW`
- `GET /api/payment-requests/:id/activity-logs` → `BOOKING_VIEW`
- payment request create/update draft → `PAYMENT_REVIEW_COORDINATOR`
- finance actions / `mark-paid` → `PAYMENT_REVIEW_FINANCE`
- `GET /api/approval-inbox` → `PAYMENT_REVIEW_COORDINATOR`
- `GET /api/queue-views` → `PAYMENT_REVIEW_COORDINATOR`
- `POST /api/queue-bulk-actions` → `PAYMENT_REVIEW_COORDINATOR`
- `GET /api/booking-jobs/:id/payment-items` → `PAYMENT_REVIEW_COORDINATOR`
- `PATCH /api/payment-items/:id` → `PAYMENT_REVIEW_COORDINATOR`
- `GET /api/cost-records` → `PAYMENT_REVIEW_COORDINATOR`
- `POST /api/cost-records` → `PAYMENT_REVIEW_COORDINATOR`
- `PATCH /api/cost-records/:id` → `PAYMENT_REVIEW_COORDINATOR`
- `DELETE /api/cost-records/:id` → `PAYMENT_REVIEW_COORDINATOR`
- `GET /api/booking-jobs/:id/cost-summary` → `PAYMENT_REVIEW_COORDINATOR`

#### Alerts
- `GET /api/alerts` → `BOARD_VIEW`
- `GET /api/alerts/monitoring-summary` → `BOARD_VIEW`
- `POST /api/alerts/bulk-actions` → `BOOKING_WORKFLOW_TRANSITION`
- `PATCH /api/alerts/:id` → `BOOKING_WORKFLOW_TRANSITION`

## Route-definition mismatches / cleanup required
The major method-mismatch set from the previous audit has now been fixed in route registration:
- alerts by id now routed as PATCH
- board-columns by key now routed as PATCH/DELETE
- cost-records by id now routed as PATCH/DELETE
- case-participants by id now routed as PATCH
- case-work-items by id now routed as PATCH
- payment-items by id now routed as PATCH
- assignments root now routed as POST
- work-logs root/by-id now routed as POST/PATCH
- inspector create/update and inspector-rate POST/PATCH routes are now exposed

### Remaining cleanup to verify in a later pass
1. Confirm whether any by-id GET detail routes should exist for:
- alerts
- board columns
- cost records
- case participants
- case work items
- payment items

2. Reconcile payment nested mutation surfaces versus route table if those writes are intended to be publicly reachable through the backend API.

3. Re-run route inventory after any future controller additions to keep route table and controller capabilities aligned.

## Recommendation before broad strict mode
### Hardened now
- board UI read paths
- workspace menu/favorites
- booking list/detail/activity
- alerts read paths
- approval inbox / queue views
- users / clients / inspectors lists
- missing-user on business routes now returns 401 in strict mode

### Harden next / policy decisions still needed
- imports commit policy (`MASTER_DATA_MANAGE` vs `BOOKING_EDIT`)
- any future by-id GET detail endpoints that product wants to expose
- nested payment mutation surfaces after route audit reconciliation

### Current pre-strict checklist status
1. Fix route-definition mismatches above → mostly done for known mismatches
2. Confirm every reachable route has one of:
   - explicit permission guard
   - explicit public/internal exception classification
   → largely done for current surfaced routes
3. Remove or reduce `DEFAULT_USER_ID` → done for backend runtime
4. Turn missing-user from graceful fallback into 401 for strict surfaces → done
5. Keep `/api/health` and `/health` as deliberate exceptions → done
