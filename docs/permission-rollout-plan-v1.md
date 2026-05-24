# Permission Rollout Plan v1

## Goal
Move Cargo from legacy role-only behavior to strict permission enforcement without breaking current operations.

## Current state
- DB has `User.permissionRole` and `UserPermissionGrant`
- Backend has permission resolver + guards on key modules
- Frontend now sends `x-user-id` via `DEFAULT_USER_ID` service env
- Runtime mode is still **graceful** when no user context exists

## Phase 0 — Stabilize the plumbing
Status: done
- Add schema primitives
- Backfill `permissionRole`
- Generate Prisma client
- Ensure frontend can send `x-user-id`
- Keep graceful fallback when user context is missing

## Phase 1 — Observability first
Status: next
1. Add logging in `requirePermission()`:
   - permission requested
   - organizationId
   - userId
   - allow/deny
   - fallback_used=true when user context missing
2. Add a daily report query:
   - endpoints still hitting fallback mode
   - top users by permission-denied events
3. Add a temporary response header for diagnostics in non-production or internal mode:
   - `x-auth-mode: strict|fallback-no-user|denied`

Success criteria:
- We can see which requests still lack user context
- We know which modules would break under full strict mode

## Phase 2 — Real user identity propagation
Status: next
1. Replace service-level `DEFAULT_USER_ID` with real session/user identity
2. Propagate authenticated user id from login/session middleware to API calls
3. Stop relying on a shared server identity for all frontend traffic
4. Ensure background/system jobs use explicit service identities

Success criteria:
- Normal UI requests always include the real acting user id
- Audit logs reflect actual operators, not a generic admin

## Phase 3 — Strict mode on read-safe modules
Status: planned
Enable hard failure when `x-user-id` is missing for:
- board views
- workspace menu/favorites
- booking list/detail reads

Rule:
- if user context missing => 401
- if user lacks permission => 403

Success criteria:
- Read surfaces work with real identities only
- No silent fallback on main operator UI

## Phase 4 — Strict mode on write modules
Status: planned
Enable hard permission enforcement for:
- booking edit
- booking workflow transitions
- board column management
- custom field updates
- workspace configuration

Success criteria:
- All writes are attributable to a real user
- No write path can bypass permission checks through missing context

## Phase 5 — Finance and sensitive workflows
Status: planned
Apply strict enforcement + override review for:
- payment request creation/update
- coordinator review actions
- finance review actions
- mark paid / disbursement / proof attachment flows
- cost records
- alerts resolution when financially relevant

Success criteria:
- Finance actions are permission-gated and auditable
- Separation between ops and finance is real in the system

## Phase 6 — Admin UI for permissions
Status: planned
Build admin pages for:
- assign `permissionRole`
- grant/revoke `UserPermissionGrant`
- inspect effective permissions per user
- view denied audit events

Recommended views:
- User list with role + permissionRole
- User detail with effective permissions
- Grant history / change log

## Phase 7 — Remove legacy role coupling
Status: later
After strict mode is stable:
1. Stop deriving effective permissions from legacy `User.role`
2. Keep `User.role` only for business/profile meaning or deprecate it
3. Move all authorization decisions to:
   - `permissionRole`
   - `UserPermissionGrant`

Success criteria:
- Ownership roles and permission roles are fully decoupled
- Authorization logic is centralized and predictable

## Recommended permission mapping baseline
- `SUPER_ADMIN`
  - all permissions
- `OPS_ADMIN`
  - board/view/manage, booking/view/edit/transition, payment coordinator review, workspace manage, master data manage
- `OPS_EDITOR`
  - board view, booking view/edit/transition, payment coordinator review
- `OPS_VIEWER`
  - board view, booking view
- `FINANCE_ADMIN`
  - board view, booking view, coordinator review, finance review
- `FINANCE_REVIEWER`
  - board view, booking view, finance review
- `INSPECTOR_PORTAL`
  - booking view only (or narrower later)

## Immediate next implementation tasks
1. Add diagnostic logging in `requirePermission()`
2. Add real current-user propagation instead of shared `DEFAULT_USER_ID`
3. Build `/users/:id/permissions` admin/read page
4. Protect board views + workspace favorites
5. Flip strict mode for read endpoints first
