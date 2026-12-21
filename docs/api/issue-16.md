# #16 · PostgreSQL và đối chiếu Swagger với OpenAPI 1.1.0

Phạm vi là 15 thao tác hiện có dưới `/api/v1`. Swagger runtime tại `/docs-json` mô tả bản local. [OpenAPI](openapi.yaml) là đích tích hợp của #37. Trước khi merge, báo cho mobile về UUID thay mã R01/D01, phân trang quán, thay đổi body đặt đơn, `history` và các trạng thái mới.

## Đối chiếu từng nhóm

Các route nghiệp vụ còn thiếu Bearer, kiểm tra phiên và phản hồi 401/403 theo #18. Tên biến đường dẫn `id` trong Swagger tương ứng với `restaurantId`, `dishId` hoặc `orderId`. Lỗi NestJS chưa thống nhất hoàn toàn với schema Error, đặc biệt mã lỗi và chi tiết từng trường. Cần bổ sung cùng PR nghiệp vụ.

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

Chưa triển khai các API phiên, hồ sơ, thiết bị, thông báo, health hoặc đối soát QR. #29 xử lý QR và If-Match. #31 phụ trách CI và HTTPS. Đơn QR mới có phương thức và trạng thái, chưa phát hành mã. Bản ghi Payment của CB8843 chỉ để thử.

## Dữ liệu và kiểm chứng

- PostgreSQL + Prisma 6.19.2. ID UUID, code hiển thị riêng. Tiền Int VND có CHECK. Timestamptz(3) cho thời gian. OrderLine giữ thứ tự, giá, tên và ghi chú. OrderEvent sắp theo version, cho phép phiên bản thanh toán xen giữa các mốc giao.
- Hai thao tác nhận và hủy cùng lúc tranh cùng version. Chỉ bên cập nhật thành công ghi thêm sự kiện. Đơn COD hoàn tất chuyển PAID. REJECTED và CANCELLED chỉ đi từ PENDING.
- 14 ví dụ đơn của #37 khớp số tiền, thứ tự thời gian và trạng thái cuối. COD và QR dùng các ảnh chụp theo mốc của hai đơn, không chèn thành 14 đơn. Seed dùng QR_PREPARING. Chưa phát hiện trường nào trong các ví dụ Order mà schema không lưu được.
- Test tích hợp so sánh tên trường và tập trường bắt buộc của 9 schema Swagger với OpenAPI, so sánh toàn bộ QR_PREPARING sau chuẩn hóa thời gian, kiểm tra restart và ghi đồng thời. Các phép so sánh này chưa kiểm chứng toàn bộ kiểu, header, auth hay response lỗi.
- Xem [hướng dẫn kiểm thử](../../backend/README.md#kiểm-thử). Không dùng bản demo với dữ liệu thật.
