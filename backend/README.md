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
- Khi ghép #18, thay `AccessGuard` bằng guard chung có kiểm tra thu hồi phiên. Giữ kiểm tra vai trò sinh viên trên route đơn. Khi ghép #23, gọi `setOrderSession` sau đăng nhập, khôi phục, làm mới và truyền `null` lúc đăng xuất. Đồng bộ bảng Prisma với #16 trước khi tạo migration chung. #24 ghi đơn, món và lịch sử trong cùng giao dịch. POST demo chưa ghi các bảng này.

### Xem thử hai sinh viên trên máy cá nhân

Tại root, dùng một PostgreSQL trống trên localhost có tên kết thúc bằng `_test`. Đặt `DATABASE_URL` trong terminal theo [hướng dẫn kiểm thử](../CONTRIBUTING.md#4-kiểm-tra-trước-pr). Chạy lần lượt `pnpm db:push`, `pnpm --dir backend build`, `pnpm test:integration` và `node backend/test/orders-preview.mjs`. Server thử chỉ nghe trên 127.0.0.1, tự sinh khóa trong RAM và dọn đơn đã tạo khi nhận Ctrl+C. Chỉ dùng với DB thử riêng vì server cấp phiên mẫu không cần mật khẩu.

Trong PowerShell thứ hai tại root, chạy

```powershell
$env:EXPO_PUBLIC_API_URL = 'http://127.0.0.1:3022/api/v1'
$env:EXPO_PUBLIC_ORDER_PREVIEW = '1'
pnpm --dir mobile exec expo start --web --localhost --port 8081
```

Mở Đơn hàng, chọn A, xem CB8843 và lịch sử CB8842. Đổi sang B, chỉ thấy CB9021 trong lịch sử. Tải lại trang, chọn lại A. Dữ liệu lấy lại từ DB. Chế độ này chỉ có trong bản dev khi bật cờ. API thật không có route cấp phiên thử.

## Thông báo đơn hàng (#30)

Các đường dẫn sau có tiền tố `/api/v1` và dùng Bearer JWT. Xem [OpenAPI](../docs/api/openapi.yaml). Server lấy người nhận từ phiên đã xác thực. Tài khoản quán cần `role=SHOP` và `shopId` trùng UUID nhà hàng. Khi ghép #18, dùng `sid` ổn định trong cùng phiên qua các lần refresh và gộp xử lý gỡ thiết bị vào logout chung. Với JWT cũ thiếu `sid`, mỗi token được xem là một phiên riêng.

| API | Cách dùng |
| --- | --- |
| PUT /devices/{deviceId} | App #35 tạo UUID một lần cho bản cài. Gửi `{"expoPushToken":"ExponentPushToken[example-only]"}` khi đăng nhập hoặc đổi token. Đăng ký lại cùng thông tin giữ nguyên liên kết. Đổi phiên hoặc token sẽ xóa hàng đợi của liên kết cũ. |
| DELETE /devices/{deviceId} | Gỡ trên phiên hiện tại khi tắt thông báo. |
| POST /auth/logout | Gỡ mọi thiết bị và thu hồi phiên hiện tại. Cả ba thao tác thành công trả 204. |
| GET /notifications | Luôn có hộp thư kể cả khi tắt push. Hỗ trợ `unreadOnly=true`, `limit` từ 1 đến 50 và `cursor` theo tài khoản, bộ lọc. |
| PATCH /notifications/{notificationId} | Gửi `{"isRead":true}`. Có thể gọi lại. ID của người khác trả 404. |

### Nguồn sự kiện và dữ liệu gửi

#24 và #25 phải ghi `OrderEvent` trong cùng giao dịch với `Order`, tăng version mỗi lần chuyển trạng thái và lưu `etaAt` khi nhận đơn. Bản demo RAM không ghi sự kiện này. Cứ 3 giây, worker đọc tối đa 100 sự kiện đã commit. Rollback không sinh thông báo. Cặp (orderId, version) xác định duy nhất một thông báo. Mỗi liên kết có trước sự kiện nhận tối đa một bản ghi gửi cho sự kiện đó.

- PENDING tạo NEW_ORDER cho quán. PREPARING, DELIVERING, ARRIVED và REJECTED báo cho sinh viên sở hữu đơn. Giờ dự kiến trong lời báo PREPARING theo giờ Việt Nam. Chờ nguồn sự kiện đối soát riêng cho hai loại PAYMENT trong hợp đồng.
- Trường `data` chỉ có `{eventId, orderId, type}`. App dùng `eventId` trùng ID hộp thư để lọc trùng và gọi API có xác thực trước khi mở đơn. Nếu mất phản hồi sau khi Expo nhận, việc thử lại có thể tạo hai push cùng ID. Đăng xuất không thu hồi được tin đã chuyển đến Expo.

### Chạy thử

1. Đặt `DATABASE_URL` trỏ đến PostgreSQL trống trên localhost, tên kết thúc bằng `_test`. Từ root chạy `pnpm db:push`, `pnpm --dir backend build`, `pnpm test:integration`. Bài test dùng HTTP thật trên localhost và PostgreSQL, giả lập phản hồi Expo, tự tạo rồi dọn dữ liệu. Xem `test/notifications.integration.mjs`.
2. Khi thử trên điện thoại, cấp biến môi trường backend theo [mẫu](.env.example). Mặc định chỉ lưu hộp thư. Để gửi, đặt `EXPO_PUSH_ENABLED=true` trước khi tạo sự kiện và cấp `EXPO_ACCESS_TOKEN` từ kho secret nếu dự án bật bảo mật push. Chạy `pnpm dev:backend` từ root. Cần bản dev đã cấu hình FCM hoặc APNs. Đăng ký thiết bị thử, tạo đơn thử qua luồng PostgreSQL rồi kiểm tra thông báo trên máy. Che token, ID và thông tin cá nhân trước khi lưu bằng chứng.
3. Worker thử tối đa 5 lần mỗi giai đoạn nếu lỗi mạng, HTTP 429 hoặc 5xx. Bỏ push chưa gửi nếu trạng thái đã thay đổi. Có ticket thì kiểm tra receipt sau 15 phút. `DeviceNotRegistered` gỡ đúng liên kết lỗi. `PROVIDER_ACCEPTED` cho biết nhà cung cấp đã nhận, vẫn cần xác minh trên điện thoại. Xem [hướng dẫn Expo](https://docs.expo.dev/push-notifications/sending-notifications/).
