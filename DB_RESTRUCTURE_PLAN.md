# Cargo DB Restructure Plan

## Goal
Refactor the data model from a payment-centered operational shape into a case-centered inspection operations model, while preserving the existing payment workflow and reusing as much of the current schema as possible.

Core target model:
- **Case** (`booking_jobs`) is the root operational entity.
- **Participants / assignments** represent who is involved in each case.
- **Work items / milestones** represent what work was done.
- **Payment requests** remain as approval/disbursement containers.
- **Payment items** become the financial outputs generated from real case participation/work.

---

## 1. Current schema assessment

### Strong existing foundations
The current Prisma schema already contains useful building blocks:
- `BookingJob` → good candidate for the root case entity.
- `InspectionAssignment` → usable foundation for inspector participation.
- `AssignmentWorkLog` → early workload tracking for inspectors.
- `PaymentRequest` + `PaymentRequestLine` + `PaymentDisbursement` → strong existing payment workflow.
- `Alert` → reusable exception signal mechanism.
- `ActivityLog` → reusable audit/history layer.

### Current schema bias
The current model is biased toward:
- booking import / matching
- assignment
- cost capture
- payment request approval

It is **not yet rich enough** for the real business flow around:
- supplier-info chase
- chat/evidence workflow
- RA/PT participation
- VerifyCargo upload progression
- final case completion state
- payment generation from participation/work items across multiple roles

---

## 2. Recommended target architecture

### Root entity
- `booking_jobs` becomes the canonical **inspection case** table.

### Execution layer
- keep `inspection_assignments` for inspector assignment specifics
- add a broader `case_participants` table for all participating roles
- add `case_work_items` for tracked operational work and milestones

### Financial layer
- keep `payment_requests`
- keep `payment_request_lines` short term
- add `payment_items` as the canonical bridge between work performed and money owed

### Exception layer
- keep `alerts`
- expand alert semantics from mostly finance/cost signals to operational blockers as well

---

## 3. Schema changes by table

## 3.1 `booking_jobs` — expand into full case record

### Keep
Current fields worth keeping:
- `id`
- `organization_id`
- `client_id`
- `coordinator_user_id`
- `reference_no`
- `booking_number`
- `source_reference`
- `country`
- `city`
- `inspection_date_last`
- `booking_status`
- `assignment_status`
- `approval_status`
- `cost_status`
- `risk_level`
- `remarks`
- `created_at`
- `updated_at`

### Add
Recommended new columns:
- `supplier_name String?`
- `source_channel ExternalSubmissionChannel?`
- `external_request_ref String?`
- `case_stage CaseStage @default(INTAKE)`
- `case_substatus CaseSubstatus @default(NEW_REQUEST)`
- `lead_inspector_id String?`
- `ra_pt_owner_user_id String?`
- `current_owner_user_id String?`
- `chat_app ChatApp?`
- `chat_group_ref String?`
- `evidence_status EvidenceStatus @default(NOT_STARTED)`
- `cloud_upload_status FilePipelineStatus @default(NOT_STARTED)`
- `verifycargo_status FilePipelineStatus @default(NOT_STARTED)`
- `finalization_status FinalizationStatus @default(NOT_STARTED)`
- `next_action String?`
- `last_check_in_at DateTime?`
- `is_blocked Boolean @default(false)`
- `blocked_reason String?`
- `done_at DateTime?`

### Why
These columns allow `booking_jobs` to directly power:
- the home operations board
- the case detail page
- operational filtering and grouping
- progress visibility without forcing the frontend to infer too much from payments

---

## 3.2 `inspection_assignments` — keep, but narrow the role

### Keep
This table is still useful for:
- inspector-specific scheduling
- assignment lifecycle
- assignment work logs
- linking inspectors and booking jobs

### Recommendation
Do **not** overload `inspection_assignments` to represent all workforce roles.
Use it specifically for field inspection assignment records.

### Optional additions
If useful, add:
- `coordination_note String?`
- `site_contact_name String?`
- `site_contact_phone String?`
- `confirmed_location String?`

### Strategic role going forward
- `inspection_assignments` = field execution for inspectors
- `case_participants` = general role participation layer

---

## 3.3 New table: `case_participants`

### Purpose
Represents all people involved in a case, not only inspectors.

### Recommended columns
- `id String @id @default(uuid())`
- `organization_id String`
- `booking_job_id String`
- `user_id String?`
- `inspector_id String?`
- `participant_type ParticipantType`
- `role CaseParticipantRole`
- `status CaseParticipantStatus @default(ASSIGNED)`
- `assigned_at DateTime?`
- `started_at DateTime?`
- `completed_at DateTime?`
- `is_primary Boolean @default(false)`
- `notes String?`
- `created_at DateTime @default(now())`
- `updated_at DateTime @updatedAt`

### Notes
- allow either `user_id` or `inspector_id` depending on who the participant is
- supports coordinator / inspector / RA / PT / reviewer / finance follow-up roles
- gives the system a normalized participation model for workforce views

---

## 3.4 New table: `case_work_items`

### Purpose
Represents real operational work done within a case.
This is the missing layer between case progress and payment generation.

### Recommended columns
- `id String @id @default(uuid())`
- `organization_id String`
- `booking_job_id String`
- `case_participant_id String?`
- `assignment_id String?`
- `task_type CaseTaskType`
- `task_label String`
- `status WorkItemStatus @default(PENDING)`
- `quantity Decimal? @db.Decimal(18, 2)`
- `unit String?`
- `started_at DateTime?`
- `completed_at DateTime?`
- `metadata_json Json?`
- `notes String?`
- `created_at DateTime @default(now())`
- `updated_at DateTime @updatedAt`

### Example task types
- `RECEIVE_REQUEST`
- `CREATE_BOOKING`
- `COLLECT_SUPPLIER_INFO`
- `ASSIGN_INSPECTOR`
- `ONSITE_INSPECTION`
- `PHOTO_REVIEW`
- `CLOUD_UPLOAD`
- `VERIFYCARGO_UPLOAD`
- `FINAL_FORM_COMPLETION`

### Why it matters
This table enables:
- operational SLA tracking
- case milestone reporting
- workload measurement
- later generation of payment items from actual work performed

---

## 3.5 `payment_requests` — keep, but reposition

### Keep
The current table is strong and should remain the approval/disbursement container.
Current useful fields include:
- `booking_job_id`
- `inspector_id`
- `assignment_id`
- `request_no`
- `source_channel`
- `payment_method`
- `currency_claim`
- `request_status`
- `total_requested_amount`
- `total_approved_amount`
- payment timestamps

### Recommendation
Reposition `payment_requests` conceptually as:
- the approval wrapper for payment bundles
- not the main operational entity

### Optional additions
- `payee_user_id String?`
- `payment_period_start DateTime?`
- `payment_period_end DateTime?`
- `source_summary Json?`

### Why
The business now requires payments for multiple roles, not just inspector-centered requests.

---

## 3.6 New table: `payment_items`

### Purpose
Represents the actual amounts owed for completed work.
This becomes the canonical line-item layer for workforce payment.

### Recommended columns
- `id String @id @default(uuid())`
- `organization_id String`
- `payment_request_id String?`
- `booking_job_id String`
- `case_participant_id String?`
- `case_work_item_id String?`
- `assignment_id String?`
- `payee_user_id String?`
- `payee_inspector_id String?`
- `role CaseParticipantRole`
- `fee_type PaymentFeeType`
- `description String`
- `quantity Decimal? @db.Decimal(18, 2)`
- `unit String?`
- `unit_rate Decimal? @db.Decimal(18, 2)`
- `currency String`
- `amount Decimal @db.Decimal(18, 2)`
- `status PaymentItemStatus @default(DRAFT)`
- `metadata_json Json?`
- `notes String?`
- `created_at DateTime @default(now())`
- `updated_at DateTime @updatedAt`

### Why
This table decouples:
- work done
- payment calculation
- payment approval

That prevents `payment_request_lines` from becoming a mixed operational + financial abstraction.

---

## 3.7 `payment_request_lines` — short-term keep, long-term optional demotion

### Recommendation
Keep it for backward compatibility and current APIs.

Long term, decide whether:
- it remains as the invoice-facing presentation layer, or
- it becomes derived from `payment_items`

### Short-term rule
Do not remove yet.
Instead:
- add `payment_items`
- gradually derive request totals and summaries from `payment_items`

---

## 3.8 `alerts` — expand operational exception coverage

### Keep
Current linking is already useful:
- `booking_job_id`
- `payment_request_id`
- `assignment_id`

### Add / extend semantics
Operational alert types should be added, such as:
- `MISSING_SUPPLIER_INFO`
- `INSPECTOR_NOT_ASSIGNED`
- `NO_PHOTOS_RECEIVED`
- `CLOUD_UPLOAD_PENDING`
- `VERIFYCARGO_PENDING`
- `FINAL_FORM_INCOMPLETE`
- `CASE_OVERDUE`
- `PAYMENT_MISMATCH`

### Optional columns
- `owner_user_id String?`
- `due_at DateTime?`
- `context_json Json?`

### Why
Alerts should help answer:
- what is blocked?
- who should act next?
- what case is at risk?

---

## 4. New enums recommended

### `CaseStage`
- `INTAKE`
- `WAITING_INFO`
- `INSPECTION_ACTIVE`
- `EVIDENCE_PROCESSING`
- `FINAL_REVIEW`
- `COMPLETED`

### `CaseSubstatus`
- `NEW_REQUEST`
- `BOOKING_CREATED`
- `PENDING_SUPPLIER_INFO`
- `INSPECTION_SCHEDULED`
- `PHOTOS_INCOMING`
- `CLOUD_UPLOADED`
- `VERIFYCARGO_UPLOADED`
- `FINAL_FORM_PENDING`
- `DONE`

### `ChatApp`
- `ZALO`
- `WECHAT`
- `WHATSAPP`
- `OTHER`

### `EvidenceStatus`
- `NOT_STARTED`
- `INCOMING`
- `REVIEWING`
- `READY`

### `FilePipelineStatus`
- `NOT_STARTED`
- `IN_PROGRESS`
- `COMPLETED`
- `BLOCKED`

### `FinalizationStatus`
- `NOT_STARTED`
- `IN_PROGRESS`
- `READY`
- `COMPLETED`

### `ParticipantType`
- `USER`
- `INSPECTOR`

### `CaseParticipantRole`
- `COORDINATOR`
- `LEAD_INSPECTOR`
- `SUPPORT_INSPECTOR`
- `RA`
- `PT`
- `REVIEWER`
- `FINANCE`

### `CaseParticipantStatus`
- `ASSIGNED`
- `IN_PROGRESS`
- `COMPLETED`
- `CANCELLED`

### `CaseTaskType`
- `RECEIVE_REQUEST`
- `CREATE_BOOKING`
- `COLLECT_SUPPLIER_INFO`
- `ASSIGN_INSPECTOR`
- `ONSITE_INSPECTION`
- `PHOTO_REVIEW`
- `CLOUD_UPLOAD`
- `VERIFYCARGO_UPLOAD`
- `FINAL_FORM_COMPLETION`

### `WorkItemStatus`
- `PENDING`
- `IN_PROGRESS`
- `COMPLETED`
- `CANCELLED`

### `PaymentFeeType`
- `INSPECTION_FEE`
- `COORDINATION_FEE`
- `PHOTO_REVIEW_FEE`
- `UPLOAD_FEE`
- `TRANSPORT_FEE`
- `OT_FEE`
- `OTHER`

### `PaymentItemStatus`
- `DRAFT`
- `PENDING_APPROVAL`
- `APPROVED`
- `PAID`
- `CANCELLED`

---

## 5. Migration plan

## Phase 1 — Case-centered foundation

### Scope
- extend `booking_jobs`
- add new enums
- extend `alerts`
- keep payment schema intact

### Outcome
- home board can become case-first
- case detail page can become the central page
- operational states become first-class data

### Risk
Low to moderate

---

## Phase 2 — Participant model

### Scope
- add `case_participants`
- backfill coordinator / lead inspector / RA/PT ownership relationships where possible
- continue using `inspection_assignments` for field-inspection specifics

### Outcome
- workforce tracking becomes normalized
- people/workforce view becomes possible

### Risk
Moderate

---

## Phase 3 — Work item model

### Scope
- add `case_work_items`
- record real operational tasks and milestones
- wire progress and SLA logic to work items

### Outcome
- workload becomes measurable
- task-level reporting becomes possible
- payment generation source data becomes available

### Risk
Moderate

---

## Phase 4 — Payment item model

### Scope
- add `payment_items`
- derive payment bundles / request totals from payment items
- optionally keep syncing presentation data into `payment_request_lines`

### Outcome
- payment is generated from actual work performed
- financial flows remain compatible with the current approval system

### Risk
Moderate to high

---

## 6. Recommended implementation priority

### Immediate priority
1. finalize target schema
2. migrate `booking_jobs` into a richer case table
3. refactor backend read models to use `booking_jobs` as the root

### Next priority
4. add `case_participants`
5. enrich alerts into operational blockers
6. upgrade booking detail into a real case detail API/view model

### After that
7. add `case_work_items`
8. add `payment_items`
9. adapt payment generation logic

---

## 7. Bottom-line answer

### Do we need a full DB rewrite?
No.

### Do we need a meaningful schema redesign?
Yes.

### What changes the most?
- the **data model orientation**
- the **read model / query layer**
- the addition of **participants**, **work items**, and **payment items**

### What remains reusable?
- `booking_jobs`
- `inspection_assignments`
- `assignment_work_logs`
- `payment_requests`
- `alerts`
- `activity_logs`

This is an additive, structured migration — not a throwaway rewrite.
