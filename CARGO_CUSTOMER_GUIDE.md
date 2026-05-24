# Cargo Customer Guide

Tài liệu này dùng để gửi cho khách hàng để hướng dẫn sử dụng hệ thống Cargo Operations.

---

## 1. Cargo là gì?

Cargo là hệ thống quản lý vận hành inspection case, giúp theo dõi toàn bộ luồng công việc từ khi tạo case, sắp xếp theo board, xử lý thiếu thông tin, theo dõi inspector, đến bước payment và issue handling.

Hệ thống hiện có các khu vực chính:
- **Inspection Cases**: board chính để xử lý case
- **Payments**: theo dõi và duyệt payment request
- **Issues**: xử lý cảnh báo, thiếu dữ liệu, case có vấn đề
- **Users / Clients / Contacts / Locations / Inspectors**: quản lý dữ liệu nền
- **Data Imports**: import dữ liệu hàng loạt bằng template
- **Board Setup**: quản lý cột hiển thị trên board

---

## 2. Đăng nhập và truy cập

- Truy cập hệ thống qua domain do đội vận hành cung cấp
- Sau khi vào hệ thống, màn hình mặc định là **Inspection Cases**
- Menu trái dùng để chuyển nhanh giữa các board khách hàng và các khu vực quản lý

---

## 3. Tổng quan giao diện chính

### 3.1 Menu bên trái
Menu bên trái gồm 2 phần chính:

**Navigate**
- Inspection Cases
- Create New Case
- Payments
- Issues

**Manage**
- Users
- Clients
- Contacts
- Locations
- Inspectors
- Data Imports
- Board Setup
- Workspace

### 3.2 Danh sách board khách hàng
Ở phía trên menu trái có danh sách các board theo khách hàng.

Người dùng có thể:
- Chọn **All boards** để xem tất cả case
- Chọn một khách hàng cụ thể để chỉ xem case của khách đó
- Tìm nhanh theo tên khách hàng bằng ô search

---

## 4. Inspection Cases, board xử lý chính

Đây là khu vực quan trọng nhất của Cargo.

### 4.1 Cách board hoạt động
Case được hiển thị theo từng lane hoặc stage.
Ví dụ:
- New Requests
- Pending Info
- In Progress
- Report in Progress
- Inspected
- Closed

Mỗi lane hiển thị:
- số lượng row
- số case ready
- số case có payment
- số case có alert

### 4.2 Các cột trên board
Tùy từng khách hàng, board có thể có cột riêng.

Các cột thường gặp gồm:
- PO
- Booking Number
- Coordinator
- Inspection Status
- Inspection Date
- Account
- Main Account
- Contacts - Supplier
- Locations - Address
- Country
- City
- Assigned Inspectors
- Report Status
- Check

Với một số khách hàng, hệ thống hỗ trợ thêm **customer-specific columns**.
Ví dụ board Amazon có thể có:
- Asin
- Node vị trí
- Warehouse code

### 4.3 Thao tác trên board
Người dùng có thể:
- mở chi tiết case bằng cách click vào row
- chỉnh nhanh một số field ngay trên board
- chọn nhiều row để chạy bulk action nếu được hỗ trợ
- lọc theo search, sort, density

### 4.4 Compact và Comfortable
Board có thể đổi chế độ hiển thị:
- **Compact**: hiển thị được nhiều cột và nhiều row hơn
- **Comfortable**: dễ đọc hơn nếu cần khoảng cách lớn hơn

---

## 5. Tạo case mới

### 5.1 Vào màn hình tạo case
Có 2 cách:
- bấm **Create New Case** ở menu trái
- vào board khách hàng rồi tạo case từ ngữ cảnh của khách đó

### 5.2 Flow tạo case
Flow tạo case hiện theo hướng nhanh và practical.

Người dùng nhập các thông tin chính như:
- Client
- Booking number
- Reference no
- Supplier
- Location
- Country / City
- Inspection date
- Owner / Coordinator / Inspector
- Remarks

Hệ thống ưu tiên dùng master data có sẵn để giảm nhập tay.

### 5.3 Mục tiêu của flow
Flow tạo case được thiết kế để:
- tạo case nhanh
- giảm lỗi dữ liệu
- tận dụng client context
- giúp case lên board ở trạng thái sạch, ít phải sửa lại

---

## 6. Import dữ liệu hàng loạt

Cargo hỗ trợ import nhiều case cùng lúc.

### 6.1 Vào khu vực import
Đi tới:
- **Data Imports** trong menu trái

Hoặc trên board, mỗi lane có nút import riêng.

### 6.2 Cách import từ board
Trên từng lane có nút import nhỏ.
Ví dụ:
- Import vào New Requests
- Import vào Pending Info

Khi người dùng import từ lane nào, preview batch sẽ ghi nhớ **target stage** của lane đó.
Sau khi confirm import, case sẽ vào đúng lane tương ứng.

### 6.3 Template import chính
Template chính cho board là:
- **BOARD_CASES_V1**

### 6.4 Required fields của BOARD_CASES_V1
Bắt buộc:
- `client_name`
- `booking_number`

### 6.5 Optional fields thường dùng
Có thể dùng thêm:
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

### 6.6 Customer-specific fields
Nếu chọn đúng customer context, có thể import thêm cột riêng theo khách hàng.

Ví dụ với Amazon:
- Asin
- Node vị trí
- Warehouse code

### 6.7 Quy trình import chuẩn
1. Chọn template
2. Chọn customer context nếu cần
3. Chọn target stage nếu import từ màn hình import tổng
4. Upload hoặc tạo preview batch
5. Validate
6. Sửa lỗi nếu có
7. Confirm Import

### 6.8 Kết quả sau import
Sau khi import thành công:
- case được tạo vào hệ thống
- case xuất hiện trên board
- nếu có target stage, case vào đúng lane tương ứng

---

## 7. Clients, Contacts, Locations

Đây là phần dữ liệu nền rất quan trọng, vì board và form tạo case sẽ dùng dữ liệu này để gợi ý và chuẩn hóa nhập liệu.

### 7.1 Clients
Mỗi client có thể có:
- tên khách hàng
- thông tin liên hệ
- quốc gia
- trạng thái
- customer field definitions

### 7.2 Contacts
Contacts dùng để quản lý:
- supplier
- freight forwarder
- contact person
- email
- phone
- country / city

### 7.3 Locations
Locations dùng để quản lý:
- nhà máy
- warehouse
- CFS
- địa chỉ thực hiện inspection
- người phụ trách
- contact details

### 7.4 Vì sao dữ liệu nền quan trọng
Nếu Clients, Contacts, Locations được khai báo đầy đủ thì hệ thống sẽ:
- gợi ý đúng supplier và location khi tạo case
- giảm lỗi nhập tay
- giúp board và import sạch hơn

---

## 8. Customer fields cho từng khách hàng

Cargo hỗ trợ cột riêng cho từng khách hàng.

Ví dụ:
- Amazon có thể cần Asin, Node vị trí, Warehouse code
- khách hàng khác có thể cần field riêng khác

Các field này:
- chỉ áp dụng cho đúng khách hàng đó
- có thể hiển thị trên board
- có thể nhập qua import
- có thể chỉnh trực tiếp trên case nếu được mở trên board

Người quản trị có thể quản lý các field này trong phần **Clients / Customer fields**.

---

## 9. Payments

Khu vực **Payments** dùng để theo dõi payment request liên quan đến case.

Người dùng có thể:
- xem danh sách payment request
- lọc theo trạng thái
- mở chi tiết payment
- thực hiện các action theo quyền được cấp

Một số trạng thái thường gặp:
- Draft
- Pending Coordinator Review
- Pending Finance Review
- Approved
- Rejected
- Paid

---

## 10. Issues

Khu vực **Issues** dùng để hiển thị cảnh báo và các vấn đề cần xử lý.

Ví dụ:
- thiếu supplier
- chưa có inspector
- thiếu dữ liệu quan trọng
- case overdue
- payment bất thường

Mục tiêu của khu vực này là giúp đội vận hành phát hiện nhanh case có rủi ro hoặc dữ liệu chưa đủ.

---

## 11. Users và phân quyền

Trong phần **Users**, quản trị viên có thể:
- xem danh sách user
- quản lý thông tin user
- theo dõi ownership liên quan đến case

Tùy cấu hình hệ thống, user có thể có vai trò như:
- coordinator
- RA/PT owner
- current owner
- finance
- inspector-related roles

---

## 12. Board Setup

Phần **Board Setup** dùng để quản lý cột hiển thị trên board.

Người quản trị có thể:
- bật hoặc tắt cột
- đổi thứ tự cột hiển thị
- thêm custom column
- chỉnh phạm vi áp dụng của cột

Tính năng này hữu ích khi mỗi khách hàng có nhu cầu nhìn dữ liệu khác nhau.

---

## 13. Quy trình vận hành khuyến nghị

Quy trình làm việc khuyến nghị cho khách hàng:

### Cách 1, làm từng case
1. Vào Inspection Cases
2. Chọn board khách hàng
3. Tạo case mới hoặc mở case hiện có
4. Cập nhật thông tin cần thiết
5. Theo dõi inspector, status, report
6. Xử lý payment hoặc issue nếu phát sinh

### Cách 2, import hàng loạt
1. Chuẩn bị file đúng template
2. Vào Data Imports hoặc import từ lane cụ thể
3. Tạo preview
4. Validate
5. Sửa các dòng lỗi
6. Confirm Import
7. Kiểm tra case xuất hiện trên board đúng lane

---

## 14. Các lưu ý quan trọng khi dùng hệ thống

- Nên khai báo **Clients / Contacts / Locations** đầy đủ trước khi vận hành nhiều case
- Khi import, luôn kiểm tra đúng template và đúng tên cột
- Nếu dùng customer-specific fields, cần chọn đúng customer context
- Nên validate trước khi confirm import
- Nếu board có quá nhiều cột, có thể dùng Compact mode để nhìn được nhiều hơn
- Nếu khách hàng cần thêm field riêng, có thể cấu hình customer fields thay vì nhập tay linh tinh trong remarks

---

## 15. FAQ ngắn

### Hỏi: Tôi không thấy case vừa import?
Trả lời:
- kiểm tra batch đã Confirm Import chưa
- kiểm tra target stage của batch
- kiểm tra đang đứng đúng board khách hàng chưa
- thử mở All boards để tìm lại

### Hỏi: Tôi không thấy cột riêng của khách hàng?
Trả lời:
- kiểm tra đã vào đúng board khách hàng chưa
- kiểm tra field đó đã được cấu hình trong customer fields chưa
- kiểm tra cột có đang bị ẩn trong Board Setup không

### Hỏi: Vì sao hệ thống không gợi ý supplier hoặc location?
Trả lời:
- thường là do master data của client chưa đủ
- cần kiểm tra lại Contacts và Locations của khách hàng đó

### Hỏi: Tôi có thể import case vào đúng lane không?
Trả lời:
- có, nếu import từ nút import ở lane cụ thể, hoặc khai báo đúng target stage trong import flow

---

## 16. Đầu mối hỗ trợ

Nếu khách hàng gặp lỗi khi dùng Cargo, khi gửi hỗ trợ nên cung cấp:
- tên khách hàng hoặc board đang dùng
- booking number hoặc batch import liên quan
- ảnh chụp màn hình nếu có
- mô tả rõ đang ở bước nào và lỗi xuất hiện khi bấm gì

Điều này giúp đội hỗ trợ xử lý nhanh hơn.

---

## 17. Gợi ý gửi khách hàng

Nếu cần gửi tài liệu này cho khách hàng, có thể dùng kèm lời nhắn ngắn như sau:

> Chào anh/chị, bên em gửi tài liệu hướng dẫn sử dụng Cargo Operations để anh/chị tham khảo. Tài liệu bao gồm cách tạo case, import dữ liệu, quản lý board, payment, issues và dữ liệu nền. Nếu cần, bên em có thể chuẩn bị thêm bản rút gọn theo đúng flow sử dụng thực tế của team mình.

---

## 18. Tên file đề xuất khi gửi khách

Có thể đổi tên file thành:
- `Cargo_Customer_Guide.md`
- `Cargo_User_Guide.md`
- `Huong_dan_su_dung_Cargo.docx` nếu cần chuyển sang Word/PDF trước khi gửi
