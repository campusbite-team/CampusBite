# CampusBite API (NestJS)

API MVP cho CampusBite, chia **2 nhóm collection**: `Khách hàng (Sinh viên)` và `Cửa hàng`.
Swagger UI có **Try it out** để gọi API trực tiếp tại `/docs`.

## Chạy local

Dùng [hướng dẫn ở root](../README.md#chạy-ứng-dụng-từ-bản-clone-mới) để cài pnpm, PostgreSQL và chạy API. Build Docker từ root với `docker build -f backend/Dockerfile .`. Khi chạy container, cấp `DATABASE_URL` trỏ tới PostgreSQL mà container truy cập được.

`GET /api/v1/pickup-points` đọc điểm nhận từ PostgreSQL. Phần còn lại là bản demo, chưa có xác thực. Không dùng dữ liệu cá nhân thật hoặc công khai server này. [Đặc tả mới](../docs/api/openapi.yaml) mô tả đích triển khai, không phải mọi route đã có trong demo.

## Endpoints demo (`/api/v1`)

Khách hàng:

| Method | Path | Mô tả |
|---|---|---|
| GET | `/restaurants` | Danh sách quán (`q`, `area`, `openOnly`) |
| GET | `/restaurants/{id}` | Chi tiết quán + thực đơn |
| GET | `/restaurants/{id}/dishes` | Thực đơn |
| POST | `/orders` | Tạo đơn |
| GET | `/orders/{id}` | Xem đơn + lịch sử trạng thái |
| PATCH | `/orders/{id}` | Gửi `status: CANCELLED` khi còn chờ nhận |

Cửa hàng (`shopId` demo: `R01`, `R02`, `R03`):

| Method | Path | Mô tả |
|---|---|---|
| GET | `/shops/{shopId}/summary` | Số liệu trong ngày |
| GET | `/shops/{shopId}/orders` | Đơn của quán (`status`) |
| PATCH | `/shops/{shopId}/orders/{id}` | Gửi `status` theo thứ tự ACCEPTED → READY → COMPLETED, hoặc REJECTED kèm `reason` khi còn chờ |
| GET | `/shops/{shopId}/dishes` | Thực đơn của quán |
| POST | `/shops/{shopId}/dishes` | Thêm món |
| PATCH | `/shops/{shopId}/dishes/{id}` | Sửa món |
| GET / PATCH | `/shops/{shopId}` | Xem hoặc cập nhật trạng thái mở cửa |

Thao tác đơn của quán khác trả `403`. Dữ liệu in-memory, reset khi restart. Chưa có auth.
