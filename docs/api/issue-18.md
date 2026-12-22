# Phiên đăng nhập và quyền truy cập · #18

Tài liệu tích hợp cho [mobile #23](https://github.com/campusbite-team/CampusBite/issues/23). Dùng đường dẫn gốc `/api/v1`, JSON theo [OpenAPI 1.1.0](openapi.yaml) và [tài khoản thử trên máy dev](../../backend/README.md#đăng-nhập-trên-máy-dev).

## Dữ liệu của phiên

| API | Yêu cầu | Thành công |
| --- | --- | --- |
| `POST /auth/register` | `email`, `password`, `name`, `phone` | 201 · `User` có vai trò `STUDENT`. Đăng nhập riêng sau khi tạo tài khoản. |
| `POST /auth/login` | `email`, `password` | 200 · `Session` |
| `GET /me` | Bearer access token | 200 · `User` hiện tại |
| `POST /auth/refresh` | `refreshToken` trong JSON | 200 · `Session` mới, thay cả hai token cũ |
| `POST /auth/logout` | Bearer access token | 204 · không có body, thu hồi riêng phiên này |

`Session` gồm `accessToken`, `refreshToken`, `expiresInSeconds` và `user`. `User` luôn có `id`, `email`, `name`, `phone` và `role`. Quán có `role = SHOP` và `shopId`. Sinh viên có `role = STUDENT` và có thể có `defaultPickupPointId`. Trường tùy chọn thiếu giá trị được bỏ qua. Tài khoản quán do nhóm cấp.

## Luồng cho mobile

1. Dùng `user.role` để chọn màn hình sau khi đăng nhập. Giữ access token trong RAM và refresh token trong Expo SecureStore. Không ghi token vào log hay lưu cùng giỏ hàng.
2. Gửi `Authorization: Bearer <accessToken>` cho các API được bảo vệ. Khi mở lại app chỉ còn refresh token, gọi refresh và lưu cặp mới trước khi tải dữ liệu riêng. Khi còn access token, dùng `GET /me` để kiểm tra phiên.
3. Access token có hạn tối đa 900 giây. Phiên hết hạn sau 30 ngày kể từ lúc đăng nhập. Mỗi lần refresh chỉ một yêu cầu thành công, hai token trước đó hết hiệu lực. Dùng chung một yêu cầu refresh cho các lượt gọi đồng thời. Không tự gửi lại thao tác ghi thiếu bảo vệ chống trùng.
4. Khi đăng xuất, gọi API rồi xóa token, cache riêng, giỏ và lịch sử điều hướng của tài khoản cũ trên thiết bị. Muốn đổi vai, đăng nhập tài khoản khác. Nếu mất mạng khi đăng xuất, thiết bị vẫn cần xóa dữ liệu cục bộ và không thể xác nhận server đã thu hồi phiên.

## Xử lý lỗi theo `code`

| HTTP | Mã | Xử lý trên app |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Kiểm tra `errors[].field`. Không gửi `role`, `shopId` hoặc `studentId` để khai danh tính. |
| 401 | `INVALID_CREDENTIALS` | Báo sai email hoặc mật khẩu tại màn đăng nhập. |
| 401 | `UNAUTHENTICATED` | Khi gọi API được bảo vệ, thử refresh một lần. Nếu refresh trả 401, xóa phiên và yêu cầu đăng nhập. |
| 403 | `FORBIDDEN` | Giữ phiên, từ chối thao tác sai vai trò hoặc sai quán. Không refresh để đổi quyền. |
| 404 | `NOT_FOUND` | Đơn sinh viên ngoài phạm vi và món không thuộc quán khi sửa được xử lý như dữ liệu không tồn tại. |
| 409 | `EMAIL_IN_USE` | Yêu cầu email khác khi đăng ký. |
| 429 | `RATE_LIMITED` | Thử lại sau. Đăng nhập và đăng ký có giới hạn riêng 10 yêu cầu/phút/IP trên mỗi tiến trình API. |

## Phạm vi tích hợp backend

- Dùng `@RequireAccess()` cho cả hai vai trò, hoặc truyền `'STUDENT'` hay `'SHOP'`. Đọc danh tính đã đối chiếu DB bằng `@CurrentActor()` và mã quán bằng `@CurrentShop()`. Chỉ đăng ký, đăng nhập và refresh đang dùng `@Public()`. Route mới thiếu khai báo quyền sẽ bị chặn.
- Các thao tác quán dùng `/shops/me`. URL cũ `/shops/{shopId}` chỉ nhận UUID của quán trong phiên. Dữ liệu trả về của các API quán cũ vẫn theo [bản #16](issue-16.md), gồm danh sách đơn dạng mảng và số liệu tại `/summary`. Đối soát QR yêu cầu phiên và `If-Match`.
- Backend lưu mật khẩu đã băm bằng scrypt với salt riêng và chỉ lưu bản băm refresh token trong `AuthSession`. Mỗi lần đăng nhập có `sid` riêng, giữ nguyên qua refresh. Khi tích hợp phần thiết bị, liên kết đăng ký thiết bị với `sid` để gỡ đúng thiết bị lúc thu hồi phiên. Nhánh này chưa có bảng thiết bị.
- Xem [cách chạy kiểm thử PostgreSQL](../../backend/README.md#kiểm-thử). Thử đổi ID qua đường dẫn, dùng sai vai trò, refresh đồng thời và đăng xuất một trong hai phiên của cùng tài khoản. Kiểm tra dữ liệu trước và sau các yêu cầu bị từ chối.
