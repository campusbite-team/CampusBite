# CampusBite API (NestJS)

API MVP cho CampusBite gồm tài khoản, phiên và nghiệp vụ của sinh viên và quán.
Swagger UI có **Try it out** để gọi API trực tiếp tại `/docs`.

## Triển khai HTTPS và CI (#31)

Xem [hướng dẫn triển khai, biến môi trường, tài khoản thử và rollback](deploy/README.md). [GitHub Actions](https://github.com/campusbite-team/CampusBite/actions/workflows/ci.yml) cài dependency theo lockfile, kiểm tra mã và OpenAPI, build API, chạy migration và integration test với PostgreSQL tách biệt. Bước `pnpm --dir backend test:container` còn kiểm tra image với một DB tạm mới, hai vai trò, mất kết nối DB và khởi động lại.

- `GET /api/v1/health` trả 200 và `{"status":"ok"}` khi truy vấn được bảng đơn. Nếu DB lỗi, API trả 503 `NOT_READY`. Header `X-CampusBite-Commit` cho biết SHA bản đang chạy.
- Với DB tích hợp, liên hệ người phụ trách backend để nhận riêng tài khoản thử đúng vai qua kênh bảo mật. Không dùng mật khẩu local. Để xác minh từ mạng ngoài, chạy [kiểm thử HTTPS trước và sau khi restart](deploy/README.md#kiểm-tra-sau-khi-triển-khai).

## Tự đăng ký tài khoản

`POST /api/v1/auth/register` nhận `email`, `password`, `name`, `phone`. Thêm `shop: { name, address }` để đăng ký quán; không có `shop` thì tạo tài khoản sinh viên. Xem hai ví dụ trong [OpenAPI](../docs/api/openapi.yaml). Không gửi `role` hoặc `shopId`.

Tài khoản chủ quán và quán mới được tạo cùng một giao dịch. Email trùng trả `409 EMAIL_IN_USE`, không để lại quán thừa. Quán mới tạm đóng, chưa thu phí giao và chưa xuất hiện trong danh sách sinh viên khi chưa có món đang hiện.

Đăng ký trả hồ sơ tài khoản, không trả token. Gọi `POST /api/v1/auth/login` để nhận phiên; tài khoản quán có `role: SHOP` và `shopId`. Chủ quán thêm món ở `POST /api/v1/shops/me/dishes`, rồi mở nhận đơn bằng `PATCH /api/v1/shops/me` với `{ "isOpen": true }`.

Với `DATABASE_URL` trỏ đến DB local có hậu tố `_test`, chạy `pnpm --dir backend build && pnpm --dir backend test:registration` từ root. Test dùng schema riêng và xóa schema khi kết thúc; không sửa dữ liệu demo.

## Chạy local

Dùng [hướng dẫn ở root](../README.md#chạy-ứng-dụng-từ-bản-clone-mới) để cài pnpm, PostgreSQL và chạy API. Nếu dùng Docker, xem [cách build với mã commit](deploy/README.md#vòng-đời-bản-phát-hành). Container tự chạy migration trên PostgreSQL được cấp qua `DATABASE_URL` khi khởi động.

Khi chạy ngoài môi trường dev, cấp thêm `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET` qua biến môi trường. Dùng hai khóa ngẫu nhiên khác nhau, mỗi khóa tối thiểu 32 byte. API dừng khi thiếu khóa, khóa quá ngắn hoặc trùng nhau. Chỉ dùng dữ liệu giả trên server demo.

### Giới hạn đăng nhập khi triển khai sau proxy

Đăng nhập và đăng ký có bộ đếm riêng, mỗi API giới hạn 10 yêu cầu/phút/IP trên một tiến trình. `LoginLimit` dùng `req.ip` do Express xác định. Cấu hình `TRUST_PROXY` ở **backend** rồi khởi động lại API.

| Đường đi của request | Giá trị `TRUST_PROXY` |
| --- | --- |
| Gọi trực tiếp, kể cả máy dev | Để trống hoặc `0`. API bỏ qua `X-Forwarded-For` do client gửi. |
| Biết IP hoặc dải mạng của reverse proxy | Ghi IP hoặc CIDR của đúng các proxy, cách nhau bằng dấu phẩy. Ví dụ `192.0.2.10,192.0.2.16/30` là địa chỉ minh họa. |
| Mọi request đều bắt buộc đi qua đúng một proxy | Có thể dùng `1` khi đã chặn truy cập trực tiếp đến cổng API và proxy ghi IP thật của client vào cuối `X-Forwarded-For`. |

Không bật tin cậy mọi nguồn. Kiểm tra proxy xử lý đúng các header chuyển tiếp theo [hướng dẫn Express](https://expressjs.com/en/guide/behind-proxies/). Khi chuẩn bị demo #36, thử từ hai IP mạng khác nhau. Sau 10 lượt đăng nhập của IP thứ nhất, lượt tiếp theo phải nhận `429 RATE_LIMITED` trong cùng phút và IP thứ hai vẫn đăng nhập được. Nhiều thiết bị dùng chung IP công cộng vẫn chia sẻ hạn mức.

### Đăng nhập trên máy dev

Sau khi lấy mã mới, chạy `pnpm install --frozen-lockfile`, `pnpm db:migrate`, `pnpm db:seed` và `pnpm --dir backend auth:setup` từ root. Bước cuối chỉ chạy với DB `campusbite` trên localhost. Lệnh `pnpm dev:backend` nạp cấu hình từ `backend/.env` và `backend/.env.auth.local`.

1. Chọn một trong các tài khoản `student1@example.invalid`, `student2@example.invalid`, `shop1@example.invalid` hoặc `shop2@example.invalid`. Mật khẩu nằm trong `backend/.env.auth.local`, theo tên tương ứng từ `STUDENT1_PASSWORD` đến `SHOP2_PASSWORD`.
2. Gọi `POST /api/v1/auth/login` với `email` và `password`. Trong Swagger, chọn **Authorize**, chỉ dán giá trị `accessToken`. Gọi `GET /api/v1/me` để kiểm tra danh tính.
3. Khi đổi tài khoản, gọi `POST /api/v1/auth/logout` để thu hồi phiên rồi xóa token trong Swagger và đăng nhập lại. Xem [luồng refresh và mã lỗi](../docs/api/issue-18.md).

## Endpoints demo (`/api/v1`)

Khách hàng

| Method | Path | Mô tả |
|---|---|---|
| GET | `/pickup-points` | Điểm nhận |
| GET | `/restaurants` | Danh sách quán dạng `{items,nextCursor}` (`limit`, `cursor`, `q`, `area`, `openOnly`) |
| GET | `/restaurants/{id}` | Chi tiết quán |
| GET | `/restaurants/{id}/dishes` | Thực đơn |
| POST | `/orders/preview` | Kiểm tra giỏ và báo giá, không lưu đơn |
| POST | `/orders` | Tạo đơn PENDING với header `Idempotency-Key` (UUID) |
| GET | `/orders` | Đơn của tôi `{items,nextCursor}`, hỗ trợ `group` (`active`, `closed`), `limit`, `cursor` |
| GET | `/orders/{id}` | Xem đơn + lịch sử trạng thái |
| PATCH | `/orders/{id}` | Gửi `status: CANCELLED` khi còn chờ nhận |

Quán dùng các endpoint `/shops/me` trong [hướng dẫn xử lý đơn cho #27 và #28](../docs/api/issue-25.md). Khi nâng cấp từ #24, chạy `pnpm db:generate` và `pnpm db:migrate` từ thư mục gốc. Migration #25 giới hạn mỗi mốc một lần trên từng đơn và kiểm tra lý do từ chối.

| Method | Path | Mô tả |
|---|---|---|
| GET | `/shops/me` | `restaurant` và `completedToday` theo ngày hoàn tất tại Việt Nam |
| GET | `/shops/me/summary` | Số liệu trong ngày, tính doanh thu theo lúc hoàn tất |
| GET | `/shops/me/orders` | `{items,nextCursor}`, hỗ trợ `status`, `limit`, `cursor` |
| GET | `/shops/me/orders/{orderId}` | Xem đơn của quán, tải lại sau xung đột |
| PATCH | `/shops/me/orders/{orderId}` | PREPARING (kèm `etaMinutes` 15/20/30) → DELIVERING → ARRIVED → COMPLETED, hoặc REJECTED kèm `reason` khi còn chờ |
| GET | `/shops/{shopId}/dishes` | Thực đơn của quán |
| POST | `/shops/{shopId}/dishes` | Thêm món |
| PATCH | `/shops/{shopId}/dishes/{id}` | Sửa món |
| GET / PATCH | `/shops/{shopId}` | Xem hoặc cập nhật trạng thái mở cửa |

Ở các URL cũ, `{shopId}` nhận UUID của quán trong phiên. `GET /shops/{shopId}` vẫn trả đối tượng quán trực tiếp và `GET /shops/{shopId}/orders` vẫn trả mảng khi dùng UUID. Đọc đơn của quán khác theo `/shops/me/orders/{orderId}` trả 404, cập nhật trái quyền trả 403. Sau 409 `INVALID_TRANSITION`, đọc `currentStatus` và tải lại chi tiết.

### Thử tạo đơn COD

Chạy `pnpm db:generate` và `pnpm db:migrate` để cập nhật Prisma và thêm khóa chống trùng. Các đơn cũ giữ nguyên. Đăng nhập bằng tài khoản sinh viên. Nếu đã có điểm nhận trước khi seed, lấy UUID thực từ `GET /api/v1/pickup-points`.

Trong Swagger, gửi body sau tới `POST /api/v1/orders/preview` sau khi bỏ `expectedTotal`. Kiểm tra phí và tổng, rồi lấy `total` làm `expectedTotal` cho `POST /api/v1/orders`. Thêm header `Idempotency-Key` bằng một UUID mới, có thể tạo trên PowerShell với `[guid]::NewGuid()`.

```json
{
  "restaurantId": "00000000-0000-4000-8000-000000000001",
  "pickupPointId": "00000000-0000-4000-8000-000000000002",
  "paymentMethod": "COD",
  "expectedTotal": 115000,
  "items": [{"dishId": "00000000-0000-4000-8000-000000000003", "quantity": 2, "note": "Không hành"}]
}
```

Mong đợi HTTP 201, phí 5.000đ, tổng 115.000đ và lịch sử bắt đầu ở PENDING. Lưu `id`, dừng API và chạy lại `pnpm dev:backend`. Gửi lại cùng khóa và body, kiểm tra vẫn nhận HTTP 201 cùng `id`. Dùng lại khóa đó với ghi chú khác trả 409 `KEY_REUSED`. Xem [mẫu hai món 109.000đ và lỗi cần xử lý cho #26](../docs/api/issue-24.md).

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

Test tạo schema riêng, chạy migration, seed và cấp tài khoản hai lần, chạy API ở hai tiến trình nối tiếp rồi dọn schema thử. Khóa JWT và mật khẩu test sinh riêng khi chạy. Test kiểm tra quyền giữa hai sinh viên và hai quán, phiên hết hạn, refresh đồng thời, đăng xuất, log API và dữ liệu trước/sau yêu cầu bị từ chối. Xem [lệnh Bash](../CONTRIBUTING.md#4-kiểm-tra-trước-pr).

### Thử đối soát QR sau review #43

Xem đầy đủ 4 endpoint (`GET /payment`, `report`, `confirm`, `reject`) và ví dụ JSON cho hai vai trò tại [tài liệu tích hợp QR #29](../docs/api/issue-29.md).

Đăng nhập theo hướng dẫn trên và đổi tài khoản trước bước xác nhận. Cả ba POST đối soát đều yêu cầu `If-Match` là version hiện tại đặt trong dấu nháy kép. Chạy `pnpm test:integration` để thử tự động với cả đơn mẫu và đơn QR mới.

| Bước với đơn QR mẫu CB8843 vừa seed | Tài khoản | Kết quả |
| --- | --- | --- |
| GET /api/v1/orders/00000000-0000-4000-8000-000000000006 | student1@example.invalid | PREPARING, UNPAID, v2 |
| GET /api/v1/orders/{orderId}/payment | student1@example.invalid | Mã QR thử, mã đối chiếu và số tiền của đơn |
| POST /api/v1/orders/{orderId}/payment/report với If-Match `"2"` | student1@example.invalid | REPORTED, v3 |
| POST /api/v1/shops/me/orders/{orderId}/payment/confirm với If-Match `"3"` | shop1@example.invalid | PAID, v4, lưu người và thời điểm |
| PATCH /api/v1/shops/me/orders/{orderId} lần lượt DELIVERING, ARRIVED, COMPLETED | shop1@example.invalid | COMPLETED, PAID, v7 |

Đơn đang ARRIVED cũng có thể báo và xác nhận trước khi hoàn thành. Luôn lấy version thực tế, đặc biệt khi đã dùng seed trước đó. Nếu nhận 412 STALE_ORDER, tải lại đơn và kiểm tra kết quả trước khi thao tác tiếp. Gửi lại cùng thao tác ở phiên bản hiện tại đã đạt đích không tăng version. QR chỉ là mô phỏng, không chuyển tiền thật.

## Thông báo đơn hàng (#30)

Các đường dẫn sau có tiền tố `/api/v1` và dùng Bearer JWT. Xem [OpenAPI](../docs/api/openapi.yaml). Server lấy người nhận từ phiên đã xác thực, quán nhận theo `shopId` của tài khoản.

| API | Cách dùng |
| --- | --- |
| PUT /devices/{deviceId} | App #35 tạo UUID một lần cho bản cài. Gửi `{"expoPushToken":"ExponentPushToken[example-only]"}` khi đăng nhập hoặc đổi token. Đăng ký lại cùng thông tin giữ nguyên liên kết. Đổi phiên hoặc token sẽ xóa hàng đợi của liên kết cũ. |
| DELETE /devices/{deviceId} | Gỡ trên phiên hiện tại khi tắt thông báo. |
| POST /auth/logout | Xóa phiên (#18), thiết bị và push đang chờ của phiên tự gỡ theo khóa ngoại. Cả ba thao tác thành công trả 204. |
| GET /notifications | Luôn có hộp thư kể cả khi tắt push. Hỗ trợ `unreadOnly=true`, `limit` từ 1 đến 50 và `cursor` theo tài khoản, bộ lọc. |
| PATCH /notifications/{notificationId} | Gửi `{"isRead":true}`. Có thể gọi lại. ID của người khác trả 404. |

### Nguồn sự kiện và dữ liệu gửi

Store ghi OrderEvent cùng giao dịch tạo và chuyển trạng thái của Order trong cùng database. Hủy đơn tạo lịch sử CANCELLED và không gửi push mới. Cứ 3 giây, worker đọc tối đa 100 sự kiện đã commit. Rollback không sinh thông báo. Cặp (orderId, version) xác định duy nhất một thông báo. Mỗi liên kết có trước sự kiện nhận tối đa một bản ghi gửi cho sự kiện đó.

- PENDING tạo NEW_ORDER cho quán. PREPARING, DELIVERING, ARRIVED và REJECTED báo cho sinh viên sở hữu đơn. Giờ dự kiến trong lời báo PREPARING theo giờ Việt Nam. Chờ nguồn sự kiện đối soát riêng cho hai loại PAYMENT trong hợp đồng.
- Trường `data` chỉ có `{eventId, orderId, type}`. App dùng `eventId` trùng ID hộp thư để lọc trùng và gọi API có xác thực trước khi mở đơn. Nếu mất phản hồi sau khi Expo nhận, việc thử lại có thể tạo hai push cùng ID. Đăng xuất không thu hồi được tin đã chuyển đến Expo.

### Nâng cấp hộp thư đã có đơn

Chạy `pnpm db:migrate` trước khi khởi động worker. Migration `202612220003_historical_notifications` lấy thời điểm bắt đầu lần cài `202612220002_notifications` thành công làm mốc. Những sự kiện trước mốc đó được lưu vào hộp thư đúng người nhận với ngày gốc và trạng thái đã đọc. Nếu worker đã tạo tin, migration chỉ sửa cờ đã đọc. Tin từ mốc đó trở đi giữ nguyên trạng thái, kể cả khi thuộc cùng một đơn. Migration không tạo lượt gửi push.

Nếu thiếu lịch sử cài đặt trong `_prisma_migrations`, bước này bỏ qua dữ liệu cũ để tránh đánh dấu nhầm tin mới. Với DB mới, seed tạo sẵn hai tin đã đọc của đơn mẫu `CB8843`. Có thể chạy lại seed mà không thay đổi trạng thái tin khác.

### Chạy thử

1. Đặt `DATABASE_URL` trỏ đến PostgreSQL trống trên localhost, tên kết thúc bằng `_test`. Từ root chạy `pnpm db:migrate`, `pnpm --dir backend build`, `pnpm test:integration`. Bài test tạo đơn và đổi trạng thái qua HTTP trên NestJS thật, dùng PostgreSQL và chỉ giả lập phản hồi Expo. Worker chạy theo từng lượt để kiểm tra kết quả. Xem `test/notifications.integration.mjs`.
2. Khi thử trên điện thoại, cấp biến môi trường backend theo [mẫu](.env.example). Mặc định chỉ lưu hộp thư. Để gửi, đặt `EXPO_PUSH_ENABLED=true` trước khi tạo sự kiện và cấp `EXPO_ACCESS_TOKEN` từ kho secret nếu dự án bật bảo mật push. Chạy `pnpm dev:backend` từ root. Dùng DB riêng đã migrate và seed. Cần bản dev đã cấu hình FCM hoặc APNs. Đăng ký thiết bị thử, tạo đơn thử qua luồng PostgreSQL rồi kiểm tra thông báo trên máy. Che token, ID và thông tin cá nhân trước khi lưu bằng chứng.
3. Worker thử tối đa 5 lần mỗi giai đoạn nếu lỗi mạng, HTTP 429 hoặc 5xx. Bỏ push chưa gửi nếu trạng thái đã thay đổi. Có ticket thì kiểm tra receipt sau 15 phút. `DeviceNotRegistered` gỡ đúng liên kết lỗi. `PROVIDER_ACCEPTED` cho biết nhà cung cấp đã nhận, vẫn cần xác minh trên điện thoại. Xem [hướng dẫn Expo](https://docs.expo.dev/push-notifications/sending-notifications/).
