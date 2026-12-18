# CampusBite API (NestJS)

API MVP cho CampusBite, chia **2 nhóm collection**: `Khách hàng (Sinh viên)` và `Cửa hàng`.
Swagger UI có **Try it out** để gọi API trực tiếp tại `/docs`.

## Chạy local

Dùng [hướng dẫn ở root](../README.md#chạy-ứng-dụng-từ-bản-clone-mới) để cài pnpm, PostgreSQL và chạy API. Build Docker từ root với `docker build -f backend/Dockerfile .`. Khi chạy container, cấp `DATABASE_URL` trỏ tới PostgreSQL mà container truy cập được.

`GET /api/v1/pickup-points` và hai truy vấn đơn của sinh viên đọc PostgreSQL. Các route demo còn lại chưa có xác thực. Không dùng dữ liệu cá nhân thật hoặc công khai server này. Xem [đặc tả API](../docs/api/openapi.yaml).

## Endpoints demo (`/api/v1`)

Khách hàng:

| Method | Path | Mô tả |
|---|---|---|
| GET | `/restaurants` | Danh sách quán (`q`, `area`, `openOnly`) |
| GET | `/restaurants/{id}` | Chi tiết quán + thực đơn |
| GET | `/restaurants/{id}/dishes` | Thực đơn |
| POST | `/orders` | Tạo đơn |
| GET | `/demo/orders/{id}` | Xem đơn demo trong RAM + lịch sử trạng thái |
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

## Đơn hàng của sinh viên

- `GET /api/v1/orders?group=closed&limit=20` trả `{ items, nextCursor }`. Dùng `group=active` cho đơn còn mở hoặc bỏ bộ lọc để lấy tất cả. Giữ cùng bộ lọc khi gửi `cursor` ở trang sau.
- `GET /api/v1/orders/{orderId}` dùng UUID. Đơn không tồn tại và đơn của người khác cùng trả 404. Cả hai API yêu cầu access JWT HS256 trong Bearer, `sub` là UUID, `role=STUDENT`, `iss=campusbite`, `aud=campusbite-api` và có `exp`. Cấp biến môi trường server `JWT_ACCESS_SECRET` bằng khóa ngẫu nhiên riêng tối thiểu 32 byte. Thiếu khóa thì từ chối truy cập.
- Khi ghép #18, thay `StudentGuard` bằng guard chung có kiểm tra thu hồi phiên. Khi ghép #23, gọi `setOrderSession` sau đăng nhập, khôi phục, làm mới và truyền `null` lúc đăng xuất. Đồng bộ bảng Prisma với #16 trước khi tạo migration chung. #24 ghi đơn, món và lịch sử trong cùng giao dịch. POST demo chưa ghi các bảng này.

### Xem thử hai sinh viên trên máy cá nhân

Tại root, dùng một PostgreSQL trống trên localhost có tên kết thúc bằng `_test`. Đặt `DATABASE_URL` trong terminal theo [hướng dẫn kiểm thử](../CONTRIBUTING.md#4-kiểm-tra-trước-pr). Chạy lần lượt `pnpm db:push`, `pnpm --dir backend build`, `pnpm test:integration` và `node backend/test/orders-preview.mjs`. Server thử chỉ nghe trên 127.0.0.1, tự sinh khóa trong RAM và dọn đơn đã tạo khi nhận Ctrl+C. Chỉ dùng với DB thử riêng vì server cấp phiên mẫu không cần mật khẩu.

Trong PowerShell thứ hai tại root, chạy

```powershell
$env:EXPO_PUBLIC_API_URL = 'http://127.0.0.1:3022/api/v1'
$env:EXPO_PUBLIC_ORDER_PREVIEW = '1'
pnpm --dir mobile exec expo start --web --localhost --port 8081
```

Mở Đơn hàng, chọn A, xem CB8843 và lịch sử CB8842. Đổi sang B, chỉ thấy CB9021 trong lịch sử. Tải lại trang, chọn lại A. Dữ liệu lấy lại từ DB. Chế độ này chỉ có trong bản dev khi bật cờ. API thật không có route cấp phiên thử.
