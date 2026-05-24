# Client Partner / Location Flow — Handoff

## Commit
- `5a50633` — `cargo: add client partner and location workflow`

## Goal
Biến nhu cầu Monday-form của khách thành flow nội bộ trong Cargo:
- quản lý **Supplier / FF contact** theo Client
- quản lý **Location** theo Client
- cho phép **1 partner -> N locations**
- cho phép tạo partner trước, location thêm sau
- cho phép link partner/location vào booking

---

## Data model
### New master-data entities
- `ClientPartner`
- `ClientLocation`

### BookingJob additions
- `partnerId`
- `locationId`

### Important business rules
- `Partner` và `Location` là **2 record khác nhau**
- không ép `locationName == companyName`
- location có thể chưa link partner
- nếu chọn cả partner + location thì backend validate consistency theo client / partner

---

## Backend
### Added routes
#### Client partners
- `GET /api/client-partners`
- `POST /api/client-partners`
- `GET /api/client-partners/:id`
- `PATCH /api/client-partners/:id`

#### Client locations
- `GET /api/client-locations`
- `POST /api/client-locations`
- `GET /api/client-locations/:id`
- `PATCH /api/client-locations/:id`

#### Booking jobs
- `POST /api/booking-jobs`
- `PATCH /api/booking-jobs/:id`
- booking read path now includes `partner` + `location`

### Validation now enforced
- partner must belong to booking client
- location must belong to booking client
- if location already linked to partner, selected partner must match

### Legacy compatibility
- `supplierName` is still kept
- if booking gets a partner and caller does not pass `supplierName`, backend syncs `supplierName` from `partner.companyName`

---

## Frontend
### Client context
In **Clients admin** each client now has:
- `Supplier / FF contacts`
- `Locations`

Both support create + update.

### New Case
New case drawer now supports:
- client
- supplier contact (`partnerId`)
- location (`locationId`)
- supplier snapshot text (`supplierName`)

### Booking detail
Booking detail now shows and edits:
- partner record
- location record
- supplier snapshot

### Board / side panel
Focused booking side panel now supports quick edit for:
- owner fields
- lead inspector
- next action
- partner
- location
- supplier snapshot

---

## Prisma / migration notes
### Required schema pieces
- `ClientPartner`
- `ClientLocation`
- `Organization.clientPartners`
- `Organization.clientLocations`
- `BookingJob.partnerId`
- `BookingJob.locationId`

### Migration
Required migration:
- `cargo/apps/backend/prisma/migrations/202604091400_client_partner_location`

### Important deployment gotchas
This feature will break at runtime if you deploy code without doing **all** of the following:

1. apply DB migration
2. regenerate Prisma client
3. restart backend

Exact sequence used successfully:

```bash
cd cargo/apps/backend
set -a && . /root/.openclaw/workspace/cargo/.env.backend && set +a
npx prisma migrate deploy
npx prisma generate
sudo systemctl restart cargo-backend.service cargo-frontend.service
```

If you skip migration, you will see errors like:
- `The table public.ClientPartner does not exist`
- `The column BookingJob.partnerId does not exist`

If you skip `prisma generate`, you will see errors like:
- `Unknown field partnerId for select statement on model BookingJob`

---

## Files most relevant to future edits
### Backend
- `cargo/apps/backend/prisma/schema.prisma`
- `cargo/apps/backend/src/routes.js`
- `cargo/apps/backend/src/modules/client-partners/controller.js`
- `cargo/apps/backend/src/modules/client-partners/service.js`
- `cargo/apps/backend/src/modules/client-locations/controller.js`
- `cargo/apps/backend/src/modules/client-locations/service.js`
- `cargo/apps/backend/src/modules/booking-jobs/controller.js`
- `cargo/apps/backend/src/modules/booking-jobs/lib.js`
- `cargo/apps/backend/src/modules/booking-jobs/service/queries.js`
- `cargo/apps/backend/src/modules/booking-jobs/service/mutations.js`

### Frontend
- `cargo/apps/frontend/lib/home-page-handler.js`
- `cargo/apps/frontend/lib/renderers.js`
- `cargo/apps/frontend/lib/board-actions.js`
- `cargo/apps/frontend/lib/page-handlers.js`
- `cargo/apps/frontend/lib/booking-detail-sections.js`
- `cargo/apps/frontend/lib/booking-case-actions.js`
- `cargo/apps/frontend/lib/panel-builders.js`

---

## Smoke test summary
Validated successfully after migrate + generate + restart:
- create partner
- create location linked to partner
- patch booking with `partnerId/locationId`
- booking detail API returns structured `partner/location`
- frontend booking detail renders partner/location values

Also confirmed validation works:
- backend rejects partner from a different client than the booking

---

## Suggested next steps
1. add stronger board filtering/search by partner/location
2. improve quick-edit UX for dependent location filtering when partner changes in-panel
3. decide long-term strategy for `supplierName`
   - keep as snapshot field
   - or progressively reduce UI reliance on it
4. optionally clean up smoke-test demo records from DB

---

## Recommended mental model for future devs
Think of this feature as a mini client master-data layer:
- `Client`
- `ClientPartner`
- `ClientLocation`
- `BookingJob` links to selected master data

Do **not** collapse partner and location into one record.
