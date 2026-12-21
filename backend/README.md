# CampusBite API (NestJS)

API MVP cho CampusBite, chia **2 nhóm collection**: `Khách hàng (Sinh viên)` và `Cửa hàng`.
Swagger UI có **Try it out** để gọi API trực tiếp tại `/docs`.

## Chạy local

Dùng [hướng dẫn ở root](../README.md#chạy-ứng-dụng-từ-bản-clone-mới) để cài pnpm, PostgreSQL và chạy API. Build Docker từ root với `docker build -f backend/Dockerfile .`. Khi chạy container, cấp `DATABASE_URL` trỏ tới PostgreSQL mà container truy cập được.

Dữ liệu lưu trong PostgreSQL. API đơn sinh viên dùng Bearer JWT. Route quán vẫn là demo chờ xác thực chung (#18). Không dùng dữ liệu cá nhân thật hoặc công khai server này. [Đặc tả mới](../docs/api/openapi.yaml) mô tả đích triển khai, không phải mọi route đã có trong demo.

## Endpoints demo (`/api/v1`)

Khách hàng

| Method | Path | Mô tả |
|---|---|---|
| GET | `/pickup-points` | Điểm nhận |
| GET | `/restaurants` | Danh sách quán dạng `{items,nextCursor}` (`limit`, `cursor`, `q`, `area`, `openOnly`) |
| GET | `/restaurants/{id}` | Chi tiết quán |
| GET | `/restaurants/{id}/dishes` | Thực đơn |
| POST | `/orders` | Tạo đơn theo phiên |
| GET | `/orders` | Danh sách đơn của sinh viên đang đăng nhập |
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

Sau khi migrate và seed trên DB mới, mở Swagger, dùng Authorize với JWT của một sinh viên có trong DB rồi gửi body sau tới `POST /api/v1/orders`. Nếu đã có điểm nhận trước khi seed, lấy UUID thực từ `GET /api/v1/pickup-points`.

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

## Đơn hàng của sinh viên

Tạo, đọc và hủy đơn trên `/api/v1/orders` lấy sinh viên từ Bearer JWT HS256 có `sub` UUID, `role=STUDENT`, `iss=campusbite`, `aud=campusbite-api` và `exp`. Cấp `JWT_ACCESS_SECRET` ngẫu nhiên tối thiểu 32 byte từ môi trường backend. Đây là guard tạm chờ #18. Khi ghép #23, gọi `setOrderSession` sau khi đăng nhập, khôi phục, làm mới token và truyền null khi đăng xuất.

- POST tạo đơn và sự kiện PENDING trong cùng giao dịch. GET hỗ trợ `group=active`, `group=closed`, `limit` từ 1 đến 50 và `cursor` theo tài khoản và bộ lọc.
- GET và PATCH /orders/{orderId} trả 404 cho đơn của người khác. Để hủy gửi `{"status":"CANCELLED"}`. Chỉ PENDING được hủy. Backend kiểm tra chủ đơn, trạng thái và version khi cập nhật, sau đó ghi OrderEvent trong cùng giao dịch. Khi quán nhận trước, tải lại đơn theo lỗi 409 INVALID_TRANSITION và currentStatus.
- Đơn, món và điểm nhận dùng chung schema và dữ liệu mua hàng đã lưu của #43. Kiểm thử bên trên dùng JWT tự sinh và kiểm tra cả trường hợp hủy đồng thời với quán nhận đơn.

### Xem thử hai sinh viên trên máy cá nhân

Dùng DB local riêng có tên kết thúc bằng `_test`, đã đặt DATABASE_URL trong terminal. Tại root, chạy lần lượt `pnpm db:migrate`, `pnpm db:seed`, `pnpm --dir backend build` và `node backend/test/orders-preview.mjs`. API xem thử chỉ lắng nghe trên 127.0.0.1, cấp phiên A/B trong bộ nhớ và dọn dữ liệu của hai tài khoản thử khi nhấn Ctrl+C. Không công khai máy chủ này.

Trong PowerShell thứ hai tại root chạy

```powershell
$env:EXPO_PUBLIC_API_URL = 'http://127.0.0.1:3022/api/v1'
$env:EXPO_PUBLIC_ORDER_PREVIEW = '1'
pnpm --dir mobile exec expo start --web --localhost --port 8081
```

Mở /student/orders, chọn A, kiểm tra CB8846 và biên lai CB8842. Chuyển sang B, chỉ thấy CB9021 trong lịch sử. Route cấp phiên thử không có trong bản server thông thường.

## Thử đối soát QR sau review #43

Chạy từ root trên DB local đã seed. Dừng API cũ, giữ đúng DATABASE_URL, chạy `pnpm db:migrate` rồi `pnpm db:generate` trước khi khởi động lại. Migration bổ sung hai cột nullable trên Payment. Không sửa migration đã chạy. Các đơn QR cũ chưa có Payment vẫn có thể xác nhận.

Hai route POST sử dụng token thử theo tài khoản seed trong lúc chờ #18. Chúng từ chối token thiếu, không hợp lệ, trùng giữa tài khoản hoặc khi NODE_ENV là production. Không đưa token vào Git, log hoặc ảnh. Mỗi token sinh dưới đây chỉ dùng cho lần chạy local này. Các route cũ vẫn dùng danh tính demo, không công khai server.

```powershell
$env:DEMO_STUDENT_TOKEN = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$env:DEMO_SHOP_1_TOKEN = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$env:DEMO_SHOP_2_TOKEN = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$env:API_HOST = "127.0.0.1"
pnpm dev:backend
```

Trong Swagger, chọn Authorize và nhập giá trị token tương ứng, không thêm chữ Bearer. Đổi tài khoản bằng Logout rồi Authorize lại. Cả hai POST đều không có body và yêu cầu If-Match là version hiện tại đặt trong dấu nháy kép. Chạy `pnpm test:integration` theo phần kiểm thử để thử tự động với cả đơn mẫu và đơn QR mới.

| Bước với đơn QR mẫu CB8843 vừa seed | Tài khoản | Kết quả |
| --- | --- | --- |
| GET /api/v1/orders/00000000-0000-4000-8000-000000000006 | JWT sinh viên seed có ID kết thúc bằng 020 | PREPARING, UNPAID, v2 |
| POST /api/v1/orders/{orderId}/payment/report với If-Match `"2"` | DEMO_STUDENT_TOKEN | REPORTED, v3 |
| POST /api/v1/shops/me/orders/{orderId}/payment/confirm với If-Match `"3"` | DEMO_SHOP_1_TOKEN | PAID, v4, lưu người và thời điểm |
| PATCH /api/v1/shops/{shopId}/orders/{id} lần lượt DELIVERING, ARRIVED, COMPLETED | Quán 1 | COMPLETED, PAID, v7 |

Đơn đang ARRIVED cũng có thể báo và xác nhận trước khi hoàn thành. Luôn lấy version thực tế, đặc biệt khi đã dùng seed trước đó. Nếu nhận 412 STALE_ORDER, tải lại đơn và kiểm tra kết quả trước khi thao tác tiếp. Gửi lại cùng thao tác ở phiên bản hiện tại đã đạt đích không tăng version. QR chỉ là mô phỏng, không chuyển tiền thật.
