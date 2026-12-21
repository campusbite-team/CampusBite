# CampusBite API (NestJS)

API MVP cho CampusBite, chia **2 nhóm collection**: `Khách hàng (Sinh viên)` và `Cửa hàng`.
Swagger UI có **Try it out** để gọi API trực tiếp tại `/docs`.

## Chạy local

Dùng [hướng dẫn ở root](../README.md#chạy-ứng-dụng-từ-bản-clone-mới) để cài pnpm, PostgreSQL và chạy API. Build Docker từ root với `docker build -f backend/Dockerfile .`. Khi chạy container, cấp `DATABASE_URL` trỏ tới PostgreSQL mà container truy cập được.

Dữ liệu lưu trong PostgreSQL. Chưa có xác thực (#18). Không dùng dữ liệu cá nhân thật hoặc công khai server này. [Đặc tả mới](../docs/api/openapi.yaml) mô tả đích triển khai, không phải mọi route đã có trong demo.

## Endpoints demo (`/api/v1`)

Khách hàng

| Method | Path | Mô tả |
|---|---|---|
| GET | `/pickup-points` | Điểm nhận |
| GET | `/restaurants` | Danh sách quán dạng `{items,nextCursor}` (`limit`, `cursor`, `q`, `area`, `openOnly`) |
| GET | `/restaurants/{id}` | Chi tiết quán |
| GET | `/restaurants/{id}/dishes` | Thực đơn |
| POST | `/orders` | Tạo đơn |
| GET | `/orders/{id}` | Xem đơn + lịch sử trạng thái |
| PATCH | `/orders/{id}` | Gửi `status: CANCELLED` khi còn chờ nhận |

Cửa hàng dùng UUID lấy từ danh sách quán.

| Method | Path | Mô tả |
|---|---|---|
| GET | `/shops/{shopId}/summary` | Số liệu trong ngày |
| GET | `/shops/{shopId}/orders` | Đơn của quán (`status`) |
| PATCH | `/shops/{shopId}/orders/{id}` | Gửi `status` theo thứ tự PREPARING (kèm `etaMinutes` 15/20/30) → DELIVERING → ARRIVED → COMPLETED, hoặc REJECTED kèm `reason` khi còn chờ |
| GET | `/shops/{shopId}/dishes` | Thực đơn của quán |
| POST | `/shops/{shopId}/dishes` | Thêm món |
| PATCH | `/shops/{shopId}/dishes/{id}` | Sửa món |
| GET / PATCH | `/shops/{shopId}` | Xem hoặc cập nhật trạng thái mở cửa |

Thao tác đơn của quán khác trả `403`. Xem [các khác biệt với #37](../docs/api/issue-16.md).

### Thử tạo đơn COD

Sau khi migrate và seed trên DB mới, mở Swagger và gửi body sau tới `POST /api/v1/orders`. Nếu đã có điểm nhận trước khi seed, lấy UUID thực từ `GET /api/v1/pickup-points`.

```json
{
  "restaurantId": "00000000-0000-4000-8000-000000000001",
  "pickupPointId": "00000000-0000-4000-8000-000000000002",
  "paymentMethod": "COD",
  "expectedTotal": 115000,
  "items": [{"dishId": "00000000-0000-4000-8000-000000000003", "quantity": 2, "note": "Không hành"}]
}
```

Mong đợi HTTP 201, phí 5.000đ, tổng 115.000đ và lịch sử bắt đầu ở PENDING. Lưu `id`, dừng API và chạy lại `pnpm dev:backend`. Đọc `GET /api/v1/orders/{id}` để so sánh. Mỗi lần POST hiện tạo đơn mới, chống gửi trùng thuộc #24.

### Nâng cấp DB local cũ

Chạy từ thư mục gốc. Ưu tiên DB trống riêng nếu chưa biết schema cũ. Sao lưu trước khi nâng cấp. Chỉ áp dụng cách dưới nếu DB cũ do `db:push` tạo, chưa có lịch sử migration và chỉ chứa bảng `pickup_points` với UUID khóa chính và `name` unique, NOT NULL như migration đầu. Kiểm tra bằng `docker compose exec postgres psql -U campusbite -c "\dt"` và lệnh tương tự với `"\d pickup_points"`. Nếu schema khác, dừng và đối chiếu trước khi đánh dấu migration.

```sh
pnpm --dir backend exec prisma migrate resolve --applied 202612200000_pickup
pnpm db:migrate
pnpm db:seed
```

### Kiểm thử

Chạy `pnpm check` từ root. Dùng PostgreSQL local và DB riêng có hậu tố `_test`. Trong PowerShell, nếu chưa có DB test, chạy `docker compose exec postgres createdb -U campusbite campusbite_test` một lần. Sau đó chạy từ root với cấu hình Compose mặc định.

```powershell
$oldUrl = $env:DATABASE_URL
try {
  $env:DATABASE_URL = "postgresql://campusbite:localonly@127.0.0.1:55432/campusbite_test"
  pnpm db:migrate
  if ($LASTEXITCODE) { throw "Migration failed" }
  pnpm --dir backend build
  if ($LASTEXITCODE) { throw "Build failed" }
  pnpm test:integration
  if ($LASTEXITCODE) { throw "Integration failed" }
} finally {
  $env:DATABASE_URL = $oldUrl
}
```

Test tạo schema riêng, chạy migration một lần và seed hai lần, chạy API ở hai tiến trình nối tiếp rồi dọn schema thử. Xem [lệnh Bash](../CONTRIBUTING.md#4-kiểm-tra-trước-pr).
