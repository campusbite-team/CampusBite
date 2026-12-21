# #35 · Thông báo đơn hàng trên Android

Nhánh `feat/35-android-notifications` dùng backend #30 ở PR #41. Màn sinh viên dùng route #22. Khi ghép #28, giữ route này để có thêm timeline. Màn quán tạm thời chỉ đọc đơn qua `GET /shops/me/orders/{orderId}`. Khi ghép #27, chuyển đích trong `NotificationBridge.tsx` sang màn của quán. Giữ kiểm tra vai trò và quyền sở hữu của server.

## Chạy lại trên máy

Dùng Node và pnpm theo CONTRIBUTING.md, PostgreSQL riêng trên localhost với tên DB trống kết thúc bằng `_test`. Đặt DATABASE_URL ở cửa sổ backend. Từ thư mục gốc chạy

```powershell
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed
pnpm check
pnpm --dir backend build
pnpm test:integration
node backend/test/orders-preview.mjs
```

Mở PowerShell thứ hai ở thư mục gốc

```powershell
$env:EXPO_PUBLIC_API_URL='http://127.0.0.1:3022/api/v1'
$env:EXPO_PUBLIC_ORDER_PREVIEW='1'
pnpm --dir mobile exec expo start --web --localhost --port 8081
```

- Trên web, vào Đơn hàng → Sinh viên A → Cá nhân → Thông báo đơn hàng. Chọn một mốc. UUID ở URL chi tiết phải khớp orderId của mục trong GET /notifications. Hai đơn mẫu có thể cùng giờ. Mã đơn đã tải hoặc sáu ký tự cuối của ID giúp phân biệt chúng.
- Quay lại Cá nhân → Chuyển sang giao diện quán → Mở phiên quán thử → Thông báo đơn hàng. Mở một tin đơn mới. Chi tiết phải là trạng thái hiện tại của đúng đơn thuộc quán. Quay lại hộp thư, mục vừa xem mất nhãn Chưa đọc.
- Server thử chỉ lắng nghe loopback, tạo phiên mẫu, quét sự kiện một lần và tắt gửi Expo. Dừng bằng Ctrl+C để dọn dữ liệu. Tắt cờ xem thử sau khi chạy.

## Kết quả trên máy

| Kiểm tra | Mong đợi và kết quả |
| --- | --- |
| 11 unit test của #35 | Đạt kiểm tra vai trò, dữ liệu sai, quyền mô phỏng, thay token, tài khoản, phản hồi muộn, thử lại, sự kiện trùng và mở từ trạng thái đóng mô phỏng. |
| Client TypeScript, NestJS, PostgreSQL | Đạt đăng ký và gỡ thiết bị, hai quán và hai sinh viên. Chạm PREPARING sau khi đã hoàn tất đọc lại COMPLETED. Đọc chéo trả 404. Sinh viên gọi API chi tiết quán trả 403. |
| Chrome 390 × 860 | Từ hai hộp thư mở đúng UUID đơn qua API thật trên máy. |
| Android | Đã xuất gói JavaScript Android bằng Expo. Chưa cài APK và chưa nhận push thật. |

## Thử trên thiết bị Android 13 (còn thiếu)

1. Cần dev build mới có expo-crypto, kênh orders, cấu hình Firebase cho vn.campusbite.app và thông tin gửi FCM trong dự án Expo. Cấp GOOGLE_SERVICES_JSON khi build. Dùng projectId từ EAS hoặc EXPO_PUBLIC_EAS_PROJECT_ID. Dùng API thử có HTTPS, cấu hình EXPO_PUSH_ENABLED=true ở server. Không lưu khóa hay token trong repo.
2. Khi ghép #23, gọi setOrderSession cho cả STUDENT và SHOP lúc đăng nhập, khôi phục, đổi token và đăng xuất. Đồng bộ useRole. Khi logout, gọi POST /auth/logout để thu hồi phiên bên server rồi xóa phiên cục bộ. App cố gỡ thiết bị cả khi đổi tài khoản. Nếu ngoại tuyến, cần xử lý thu hồi phía server khi có mạng lại.
3. Với từng vai trò, mở Thông báo đơn hàng → Bật thông báo. Thử cho phép và từ chối trên API 33. Khi bị từ chối, hộp thư và xem đơn vẫn hoạt động. Bật lại trong Cài đặt rồi quay về app để đăng ký lại.
4. Tạo đơn cho quán, thử lần lượt nhận với ETA 20 phút, giao, báo tới. Dùng đơn khác để thử từ chối. Kiểm tra khi đang mở, chạy nền, và sau khi đóng app rồi chạm tin. So sánh với API, thử hai lần cùng eventId và thử chạm tin cũ sau khi đổi tài khoản.
5. Ghi phiên bản, thời điểm, trạng thái quyền và kết quả. Che thông tin cá nhân, UUID, token và dữ liệu thanh toán khi đính kèm bằng chứng. Chỉ nghiệm thu sau khi kiểm tra thiết bị và tích hợp phiên thật.
