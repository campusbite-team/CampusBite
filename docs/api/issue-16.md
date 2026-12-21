# #16 · PostgreSQL và đối chiếu Swagger với OpenAPI 1.1.0

Phạm vi là 15 thao tác ban đầu và 2 POST đối soát QR dưới `/api/v1`. Swagger runtime tại `/docs-json` mô tả bản local. [OpenAPI](openapi.yaml) là đích tích hợp của #37. Trước khi merge, báo cho mobile về UUID thay mã R01/D01, phân trang quán, thay đổi body đặt đơn, `history` và các trạng thái mới.

## Đối chiếu từng nhóm

Các route nghiệp vụ ban đầu còn thiếu Bearer, kiểm tra phiên và phản hồi 401/403 theo #18. Tên biến đường dẫn `id` trong Swagger tương ứng với `restaurantId`, `dishId` hoặc `orderId`. Lỗi NestJS chưa thống nhất hoàn toàn với schema Error, đặc biệt mã lỗi và chi tiết từng trường. Cần bổ sung cùng PR nghiệp vụ.

| Swagger hiện tại | Đã xử lý | Phần còn lại theo #37 |
| --- | --- | --- |
| GET /pickup-points | Mảng UUID và tên, đọc PostgreSQL | Gắn phiên ở #18 |
| GET /restaurants | items, nextCursor, limit 1–50 và phí thực thu | Cursor hiện là UUID, cần gắn với tài khoản và bộ lọc. q, area, openOnly là bộ lọc demo bổ sung |
| GET /restaurants/{id} và GET /restaurants/{id}/dishes | Tách thông tin quán và danh sách món. Không hiện món ẩn | Xác thực, chuẩn lỗi trong PR danh mục |
| POST /orders | Nhận Checkout, dùng hồ sơ demo, lưu giá, điểm nhận, liên hệ, phí và sự kiện đầu. Kiểm tra expectedTotal | #24 thêm preview, Idempotency-Key theo sinh viên, xử lý retry và lỗi chi tiết. Hiện mỗi POST có thể tạo thêm đơn |
| GET và PATCH /orders/{id} | Trả Order kèm history. Chỉ chủ demo được đọc và hủy khi PENDING | #18 dùng danh tính thật. #25 siết body chỉ CANCELLED, chuẩn lỗi. Thiếu GET /orders của sinh viên |
| GET và PATCH /shops/{shopId} | Thông tin quán và isOpen | Đổi sang /shops/me sau #18. GET cần restaurant và completedToday. Bổ sung sửa hồ sơ và GET/PATCH delivery-fee |
| GET /shops/{shopId}/summary | Tổng quan demo theo ngày tạo đơn, UTC+7 | Không có route này trong spec. Chuyển số hoàn tất theo ngày hoàn tất vào GET /shops/me |
| GET và POST /shops/{shopId}/dishes, PATCH /shops/{shopId}/dishes/{id} | Đọc, tạo, cập nhật giá, trạng thái, ảnh URL và ẩn món | PR thực đơn chuyển sang /shops/me, đồng bộ ràng buộc DTO và upload ảnh |
| GET /shops/{shopId}/orders | Lọc status, trả mảng | Chuyển sang /shops/me/orders, phân trang items/nextCursor và thêm GET chi tiết đơn của quán |
| PATCH /shops/{shopId}/orders/{id} | Kiểm tra quán, ETA, lý do, phiên bản và lịch sử trong một transaction. Chặn hoàn tất QR chưa trả | #25 chuyển sang /shops/me, mô tả Action bằng oneOf và từ chối trường thừa theo từng action |

Sai thứ tự hoặc thua tranh chấp cập nhật trạng thái trả HTTP 409 với INVALID_TRANSITION và currentStatus đọc từ DB. #40 có thể phân biệt với lỗi chung.

POST /orders/{orderId}/payment/report và POST /shops/me/orders/{orderId}/payment/confirm dùng If-Match, tăng version khi thay đổi và giữ nguyên lịch sử giao hàng. Token thử gắn với tài khoản seed, cần thay bằng phiên thật ở #18. #29 còn phần phát hành/đọc QR, từ chối đối soát và tích hợp quyền thực. Chưa triển khai API phiên, hồ sơ, thiết bị, thông báo hay health. #31 phụ trách CI và HTTPS.

## Rebase #39, #40 và #41

- [#39 ở 2bf0df8](https://github.com/campusbite-team/CampusBite/pull/39/commits/2bf0df843aaef7ac9d30d309560db50eea88d24e) và #41 đã dùng `OrderLine` và `Order.pickupName` của #43. Khi rebase, giữ migration `202612210001_payment_confirmation` và các trường xác nhận của `Payment`. API vẫn trả `pickupPoint.name`.
- `OrdersService` của #39 dùng chung `receipt` và `present` từ `store.ts`. `createOrder(input, studentId)` nhận chủ đơn từ controller. `transitionOrder(id, action, actor)` kiểm tra `{ studentId }` hoặc `{ shopId }` khi cập nhật. #43 truyền tài khoản mẫu từ controller. Khi ghép #39, giữ một bộ route đơn sinh viên trong `OrdersController`, lấy ID từ phiên và giữ `PaymentController` cho hai POST đối soát.
- Nếu bỏ `Store.findOrder` khi ghép #39, chuyển ca kiểm thử đọc đơn của hai sinh viên sang `OrdersService.detail(studentId, id)`. #40 dùng `INVALID_TRANSITION` và `currentStatus` khi hủy muộn. Khi ghép #41, giữ các model thông báo cùng các trường xác nhận thanh toán. Chạy lại kiểm thử của từng nhánh sau rebase, kể cả ca hủy đồng thời và đơn QR.

## Dữ liệu và kiểm chứng

- PostgreSQL + Prisma 6.19.2. ID UUID, code hiển thị riêng. Tiền Int VND có CHECK. Timestamptz(3) cho thời gian. OrderLine giữ thứ tự, giá, tên và ghi chú. OrderEvent sắp theo version, cho phép phiên bản thanh toán xen giữa các mốc giao.
- Hai thao tác nhận và hủy cùng lúc tranh cùng version. Chỉ bên cập nhật thành công ghi thêm sự kiện. Đơn COD hoàn tất chuyển PAID. REJECTED và CANCELLED chỉ đi từ PENDING.
- 14 ví dụ đơn của #37 khớp số tiền, thứ tự thời gian và trạng thái cuối. COD và QR dùng các ảnh chụp theo mốc của hai đơn, không chèn thành 14 đơn. Seed dùng QR_PREPARING. Chưa phát hiện trường nào trong các ví dụ Order mà schema không lưu được.
- Test tích hợp so sánh tên trường và tập trường bắt buộc của 9 schema Swagger với OpenAPI, so sánh toàn bộ QR_PREPARING sau chuẩn hóa thời gian, kiểm tra restart và ghi đồng thời. Các phép so sánh này chưa kiểm chứng toàn bộ kiểu, header, auth hay response lỗi.
- Xem [hướng dẫn kiểm thử](../../backend/README.md#kiểm-thử). Không dùng bản demo với dữ liệu thật.
