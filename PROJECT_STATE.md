# Cargo Project State

_Last updated: 2026-04-11 18:44 Asia/Saigon_

Mục tiêu của file này: để mỗi lần `/new` hoặc `/reset`, chỉ cần đọc file này là nắm nhanh:
- đang làm cái gì
- đã chốt gì
- đã xong đến đâu
- còn vướng gì
- bước tiếp theo nên làm gì
- các bẫy runtime/service đã gặp để không dẫm lại

---

## 1. Project focus hiện tại

Project đang tập trung vào 2 cụm chính:

1. **Board / import flow cho Cargo**
   - đưa import Excel vào workflow tạo nhiều case trên board
   - làm UX đủ rõ cho người dùng vận hành
   - ưu tiên practical v1, tái dùng hạ tầng sẵn có

2. **Management surfaces / customer-facing polish**
   - Users / Clients / Inspectors / Imports pages
   - wording, layout, density, shell consistency
   - làm app bớt thô, bớt “internal tooling raw”

---

## 2. Core decisions đã chốt

### 2.1 Import strategy
- **Không build hệ import song song.**
- Reuse hạ tầng **`import-batches`** đang có.
- Template chính cho board import là:
  - **`BOARD_CASES_V1`**

### 2.2 `BOARD_CASES_V1` scope
- v1 là **create-only**
- duplicate `booking_number` = **invalid**
- chưa làm update/merge case cũ

### 2.3 Customer-facing wording
Chỉ đổi **display labels / copy**, tránh đụng enum/logic nội bộ khi không cần.

Board stage labels hiện theo hướng user-facing:
- `Intake` → **New Requests**
- `Waiting for Info` → **Pending Info**
- `Inspection Active` → **In Progress**
- `Evidence Processing` → **Report in Progress**
- `Finalization` → **Inspected**
- `Completed` → **Closed**

### 2.4 UX import đúng hướng user đã chốt
User không muốn 1 import CTA lớn chung trên top board.
UX đúng hiện tại là:
- **mỗi lane có nút import nhỏ riêng**
- bấm lane nào thì import mặc định vào **lane đó**

### 2.5 Permission/role direction
- Tách **case ownership roles** khỏi **system permission roles**
- `RA/PT` hiện được support practical qua inference `OPS_EDITOR` theo title hints

---

## 3. Import flow trạng thái hiện tại

### 3.1 Backend/import-batch infrastructure
Đã có skeleton usable cho `BOARD_CASES_V1`.

Đã làm:
- backend route tạo import batch:
  - `POST /api/import-batches`
- validate batch
- commit batch
- commit tạo `BookingJob`
- validation cho `BOARD_CASES_V1`

### 3.2 `BOARD_CASES_V1` fields
**Required**
- `client_name`
- `booking_number`

**Optional**
- `reference_no`
- `po_number`
- `supplier_name`
- `country`
- `city`
- `inspection_date`
- `shipment_type`
- `coordinator_email`
- `pt_owner_email`
- `current_owner_email`
- `lead_inspector_email`
- `remarks`

### 3.3 Validation đã có
- missing required fields
- duplicate `booking_number` trong file
- duplicate `booking_number` trong hệ thống (case-insensitive)
- client lookup qua normalized name
- email lookup cho coordinator / pt owner / current owner / lead inspector

### 3.4 Commit enrich/store
Import commit hiện đã fill được các field như:
- `clientId`
- `coordinatorUserId`
- `raPtOwnerUserId`
- `currentOwnerUserId`
- `leadInspectorId`
- booking/reference/PO/shipment/supplier/location/date/remarks
- `createdFromImportBatchId`

### 3.5 Main runtime verification
Quan trọng: import skeleton **đã verify trên runtime chính**, không còn chỉ ở backend phụ.

Đã xác nhận:
- backend main `127.0.0.1:3200` đã reload code mới
- `POST /api/import-batches` chạy thật
- create / validate / commit path chạy thật
- commit tạo `BookingJob` thật trên runtime chính

---

## 4. Direct import từ board - trạng thái hiện tại

### 4.1 Frontend direct import v1
Đã có hướng practical:
- user bấm import từ board
- chọn file `.xlsx` từ máy
- frontend parse file bằng SheetJS/browser bundle
- tạo preview batch
- redirect vào batch detail

### 4.2 Lane-specific import
Đây là hướng user đã chốt và cần giữ:
- mỗi lane header có nút import nhỏ
- ví dụ:
  - `📥 Import to New Requests`
  - `📥 Import to Pending Info`
- click lane nào thì giữ `targetStage` cho lane đó

### 4.3 `targetStage`
Flow practical hiện tại:
1. lane button gửi kèm `targetStage`
2. create preview batch giữ metadata `targetStage`
3. commit đọc `targetStage`
4. `BookingJob` được tạo vào đúng stage tương ứng, thay vì luôn rơi về default intake

### 4.4 Top-level import CTA
User **không muốn** import CTA lớn chung ở top board.
Đã dọn để import không còn gây hiểu nhầm là “import cho cả board”.

### 4.5 Điều cần luôn verify
Không chỉ grep token global `Import Excel`.
Phải verify đúng:
- live HTML của board
- lane header thực sự có import button riêng
- runtime đang là service chuẩn, không phải process chạy tay

---

## 5. Runtime / service traps rất quan trọng

### 5.1 Live frontend mapping
- `https://cargo.io.vn` → nginx → `127.0.0.1:3100`
- live frontend chuẩn là:
  - **`cargo-frontend.service`**
- backend chính:
  - **`127.0.0.1:3200`**

### 5.2 Trap lớn nhất đã gặp nhiều lần
Đã nhiều lần có **manual Node process** chiếm `3100`, gây:
- `cargo-frontend.service` crash loop
- `EADDRINUSE`
- source đã sửa nhưng live UI nhìn như bản cũ hoặc bản sai context
- xuất hiện lỗi kiểu:
  - `Missing user context`

### 5.3 Rule bắt buộc trước khi kết luận “live chưa ăn code”
Luôn check trước:
1. ai đang chiếm port `3100`
2. `cargo-frontend.service` có active/running thật không
3. live HTML lấy từ đúng runtime/service chuẩn chưa

Nếu thấy lệch runtime:
- kill process manual chiếm port
- restart lại `cargo-frontend.service`
- verify lại bằng live HTML/runtime thật

### 5.4 Imports page bug lesson
Đã từng có lỗi imports route treo do fetch path không mang user context.
Khi debug imports page / create preview / validate / commit ở frontend, luôn check:
- fetch helper có đi qua current user context không
- action handler có dùng user-aware call không

---

## 6. Management pages / polish trạng thái hiện tại

### 6.1 Users management
Đã có shell-native routes canonical:
- `/?section=operations&page=users`
- `...?userId=:id`
- `...?userId=:id&userMode=edit`

Đã có:
- list / detail / edit flow
- validation field-level
- audit/activity blocks
- filter/search practical

### 6.2 Users / Clients / Inspectors / Imports visual direction
Đã có nhiều pass cleanup theo hướng:
- gọn
- practical
- product-like hơn
- bớt strip thô / bớt shell lạc quẻ
- đồng bộ giữa các page management

Đã làm những hướng chính:
- normalize table headers
- giảm uppercase nặng ở table header
- cleanup top strip / hero shell
- đồng bộ shell của Users / Clients / Inspectors / Imports
- bỏ status trùng lặp trong cột tên khi đã có cột Status riêng

### 6.3 Cái đã bị user chê và cần nhớ
User rất nhạy với các lỗi này:
- top strip mỏng/lạc quẻ
- card count lệch góc, header vỡ layout
- status lặp cả trong name cell lẫn cột Status
- các page quản lý không cùng một hệ UI

Khi polish tiếp, ưu tiên:
- practical
- phẳng hơn
- ít “design nửa mùa”
- ít trang trí nhưng sạch

---

## 7. Board density / compact direction

User đã feedback rõ:
- board đang quá dày
- nhìn được ít lane
- nhìn được ít cột
- row height quá cao
- font quá to / quá đậm

Đã có các pass compact:
- giảm padding
- giảm font/weight
- giảm chip bloat
- co sticky columns
- đưa default density về **compact**
- normalize table header style

Tuy vậy, đây là vùng cần tiếp tục tinh chỉnh nếu user còn thấy chật.
Hướng nên tiếp tục nếu cần:
- line clamp text mạnh hơn
- ẩn bớt metadata phụ
- giảm thêm chip/status footprint
- co sticky columns thêm nữa

---

## 8. Files đáng nhớ đã bị đụng nhiều

### Backend
- `apps/backend/src/modules/import-batches/templates.js`
- `apps/backend/src/modules/import-batches/service.js`
- `apps/backend/src/modules/booking-jobs/service/imports.js`
- `apps/backend/src/routes.js`

### Frontend
- `apps/frontend/lib/operations-board.js`
- `apps/frontend/lib/renderers.js`
- `apps/frontend/lib/master-data-pages.js`
- `apps/frontend/lib/page-handlers.js`
- `apps/frontend/lib/home-page-handler.js`
- `apps/frontend/lib/import-actions.js`
- `apps/frontend/lib/styles.js`
- `apps/frontend/server.js`
- `apps/frontend/lib/detail-page-ui.js`

---

## 9. Current likely next steps

Tùy feedback tiếp theo từ user, các bước hợp lý nhất là:

### A. Nếu tiếp tục import UX
- verify lại lane-specific import trên đúng live runtime user đang nhìn
- polish label của lane import button nếu còn dài/xấu
- cân nhắc dropdown/cleaner display cho `Target stage` trong import center
- nếu cần, làm template/sample download cho `BOARD_CASES_V1`

### B. Nếu tiếp tục board UI compactness
- thêm một pass dense mode thực sự cho operations board
- giảm metadata phụ trong cell
- tiếp tục co width footprint của các cột hay dùng

### C. Nếu tiếp tục management page polish
- rút subtitle/copy của header còn ngắn hơn
- rà tiếp các block label/metric uppercase ngoài table headers
- đảm bảo Clients / Inspectors / Imports không bị header vỡ layout như Users trước đó

---

## 10. Quick startup checklist cho session mới

Khi vào session mới để làm tiếp project này:

1. Đọc file này trước.
2. Xác định user đang muốn tiếp phần nào:
   - import flow
   - board compactness
   - management page polish
3. Trước khi verify UI live:
   - check `cargo-frontend.service`
   - check port `3100` có bị process manual chiếm không
4. Verify bằng **live runtime HTML/service thật**, không chỉ source code.
5. Không claim “done” nếu user-facing runtime chưa phản ánh đúng thứ user đang nhìn.

---

## 11. One-line summary

Hiện project đã có:
- import-batch skeleton cho `BOARD_CASES_V1` chạy thật trên runtime chính
- direct import/lane-specific import direction đã được chốt về UX
- nhiều pass polish cho board + management pages

Nhưng nguyên tắc sống còn là:
- **luôn verify trên đúng live runtime**
- **cảnh giác process manual chiếm port 3100**
- **ưu tiên practical UI hơn là trang trí**
