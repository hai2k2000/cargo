# Cargo User Guide

Tài liệu này là bản hướng dẫn ngắn gọn để khách hàng sử dụng hệ thống Cargo Operations trong công việc hằng ngày.

---

## 1. Mục đích của hệ thống

Cargo Operations là hệ thống giúp quản lý toàn bộ quá trình xử lý inspection case, từ lúc tiếp nhận yêu cầu, theo dõi tiến độ trên board, cập nhật người phụ trách, đến xử lý payment và các issue phát sinh.

Hệ thống giúp đội vận hành:
- theo dõi case tập trung
- giảm thất lạc thông tin
- import dữ liệu hàng loạt nhanh hơn
- quản lý các trường dữ liệu riêng theo từng khách hàng
- kiểm soát payment và issue trong cùng một nền tảng

---

## 2. Các khu vực chính

Sau khi đăng nhập, người dùng sẽ làm việc chủ yếu ở các khu vực sau:

### Inspection Cases
Là board chính để theo dõi và xử lý case.

### Create New Case
Dùng để tạo case mới thủ công.

### Payments
Dùng để theo dõi và xử lý payment request.

### Issues
Dùng để theo dõi các cảnh báo hoặc case đang thiếu dữ liệu, có rủi ro hoặc cần xử lý thêm.

### Clients / Contacts / Locations / Inspectors
Là khu vực quản lý dữ liệu nền để phục vụ cho quá trình tạo case và vận hành.

### Data Imports
Dùng để import nhiều case cùng lúc bằng file mẫu.

---

## 3. Cách làm việc trên board

Board là nơi người dùng làm việc thường xuyên nhất.

### Board hiển thị theo từng khách hàng
Người dùng có thể:
- xem tất cả case ở chế độ **All boards**
- chọn riêng board của từng khách hàng
- tìm nhanh khách hàng ở menu bên trái

### Board hiển thị theo từng giai đoạn xử lý
Các case được chia theo từng lane như:
- New Requests
- Pending Info
- In Progress
- Report in Progress
- Inspected
- Closed

Cách chia này giúp đội vận hành nhìn nhanh tình trạng hiện tại của từng case.

### Những gì có thể làm trên board
Người dùng có thể:
- mở case để xem chi tiết
- cập nhật nhanh một số thông tin trực tiếp trên board
- theo dõi owner, coordinator, inspection date, report status
- lọc và tìm kiếm case
- chuyển chế độ hiển thị Compact để xem được nhiều cột hơn

---

## 4. Tạo case mới

Người dùng có thể tạo case mới bằng nút **Create New Case**.

Thông tin thường cần nhập gồm:
- khách hàng
- booking number
- reference number
- supplier
- location
- inspection date
- owner hoặc coordinator
- remarks nếu cần

Hệ thống được thiết kế để tận dụng dữ liệu nền đã có, giúp giảm nhập tay và hạn chế sai sót.

---

## 5. Import dữ liệu hàng loạt

Cargo hỗ trợ import nhiều case cùng lúc, phù hợp khi có số lượng booking lớn.

### Cách import
Người dùng vào **Data Imports** hoặc import trực tiếp từ từng lane trên board.

### Quy trình import chuẩn
1. Chọn đúng template
2. Chọn customer context nếu có
3. Tạo preview batch
4. Validate dữ liệu
5. Kiểm tra các dòng lỗi nếu có
6. Confirm Import

### Template chính
Template đang dùng cho board là:
- **BOARD_CASES_V1**

### Trường bắt buộc
- `client_name`
- `booking_number`

### Một số trường thường dùng thêm
- `reference_no`
- `po_number`
- `supplier_name`
- `country`
- `city`
- `inspection_date`
- `coordinator_email`
- `current_owner_email`
- `lead_inspector_email`
- `remarks`

### Import vào đúng lane
Nếu người dùng import từ nút import của từng lane, hệ thống sẽ tự ghi nhớ lane đích. Sau khi confirm import, case sẽ vào đúng khu vực tương ứng trên board.

---

## 6. Customer-specific fields

Một số khách hàng cần những trường dữ liệu riêng.

Ví dụ với Amazon, board có thể hiển thị thêm:
- Asin
- Node vị trí
- Warehouse code

Những trường này:
- chỉ áp dụng cho đúng khách hàng đó
- có thể hiển thị trực tiếp trên board
- có thể nhập từ file import
- có thể được quản lý riêng trong cấu hình khách hàng

Điều này giúp hệ thống phù hợp hơn với quy trình thực tế của từng account.

---

## 7. Quản lý dữ liệu nền

Để hệ thống hoạt động tốt, khách hàng nên duy trì đầy đủ dữ liệu nền ở các mục sau:

### Clients
Lưu thông tin khách hàng và cấu hình riêng theo account.

### Contacts
Lưu supplier, freight forwarder và thông tin liên hệ liên quan.

### Locations
Lưu nhà máy, warehouse, CFS hoặc địa điểm inspection.

### Inspectors
Lưu danh sách inspector và thông tin phục vụ cho việc phân công.

Khi dữ liệu nền đầy đủ, việc tạo case và import sẽ chính xác và nhanh hơn rất nhiều.

---

## 8. Payments

Khu vực **Payments** giúp theo dõi các payment request liên quan đến case.

Người dùng có thể:
- xem danh sách payment request
- lọc theo trạng thái
- mở chi tiết payment
- xử lý theo quyền được cấp

Ví dụ các trạng thái thường gặp:
- Draft
- Pending Coordinator Review
- Pending Finance Review
- Approved
- Rejected
- Paid

---

## 9. Issues

Khu vực **Issues** giúp theo dõi các case có vấn đề cần xử lý.

Ví dụ:
- thiếu supplier
- chưa gán inspector
- thiếu dữ liệu quan trọng
- case trễ hạn
- cảnh báo liên quan đến payment hoặc vận hành

Nhờ đó, đội vận hành có thể phát hiện và xử lý sớm các điểm nghẽn.

---

## 10. Khuyến nghị sử dụng

Để sử dụng Cargo hiệu quả, nên áp dụng theo các nguyên tắc sau:

- cập nhật Clients, Contacts, Locations đầy đủ trước khi chạy nhiều case
- dùng import cho các lô booking lớn
- luôn validate trước khi confirm import
- sử dụng customer-specific fields khi khách hàng có yêu cầu dữ liệu riêng
- dùng Compact mode khi cần theo dõi nhiều cột trên board
- kiểm tra Issues thường xuyên để tránh sót case lỗi hoặc thiếu dữ liệu

---

## 11. Hỗ trợ khi có lỗi

Khi cần hỗ trợ, nên gửi kèm các thông tin sau:
- tên khách hàng hoặc tên board
- booking number hoặc import batch liên quan
- ảnh chụp màn hình nếu có
- mô tả ngắn lỗi xảy ra ở bước nào

Thông tin càng rõ thì việc hỗ trợ sẽ càng nhanh.

---

## 12. Gợi ý lời nhắn gửi kèm khách hàng

> Chào anh/chị, bên em gửi tài liệu hướng dẫn sử dụng Cargo Operations để team mình tham khảo. Tài liệu này tập trung vào các thao tác chính như tạo case, làm việc trên board, import dữ liệu, theo dõi payment và xử lý issue. Nếu cần, bên em có thể chuẩn bị thêm bản hướng dẫn chi tiết theo đúng quy trình sử dụng thực tế của team anh/chị.
