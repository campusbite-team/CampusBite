# #35 · Thông báo đơn hàng trên Android

Màn sinh viên dùng `/orders/[id]` (#22, #28). Thông báo đơn mới mở màn xử lý đơn của quán `/shop/orders/[id]` (#27). Từ Tổng quan, kiểm tra cả nút hộp thư và ô đơn chờ. Vào hộp thư, chạm một đơn mới và kiểm tra có thể nhận đơn hoặc từ chối. Quay lại danh sách đơn, mở lại hộp thư rồi chọn một đơn khác để kiểm tra điều hướng.

## Chạy lại trên máy

Chuẩn bị DB, tài khoản và API theo [backend/README.md](../../../backend/README.md#đăng-nhập-trên-máy-dev), rồi mở app web với `EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1`. API ghi hộp thư mỗi 3 giây, kể cả khi tắt gửi Expo.

- Đăng nhập student1, vào Cá nhân → Thông báo đơn hàng. Chọn một mốc, app mở đúng đơn với trạng thái hiện tại. Quay lại, mục vừa xem mất nhãn Chưa đọc.
- Đổi sang shop1, mở Thông báo đơn hàng ở trang chủ của quán rồi chọn một tin đơn mới.

## Kết quả trên máy

| Kiểm tra | Mong đợi và kết quả |
| --- | --- |
| Unit test của #35 | Đạt kiểm tra vai trò, dữ liệu sai, quyền mô phỏng, thay token, tài khoản, phản hồi muộn, thử lại, sự kiện trùng và mở từ trạng thái đóng mô phỏng. |
| Client TypeScript, NestJS, PostgreSQL | Đạt đăng ký và gỡ thiết bị, hai quán và hai sinh viên. Chạm PREPARING sau khi đã hoàn tất đọc lại COMPLETED. Đọc chéo trả 404. Sinh viên gọi API chi tiết quán trả 403. |
| Chrome 390 × 860 | Từ hai hộp thư mở đúng UUID đơn qua API thật trên máy. |
| Android | Đã xuất gói JavaScript Android bằng Expo. Chưa cài APK và chưa nhận push thật. |

## Thử trên thiết bị Android 13 (còn thiếu)

1. Cần dev build mới có expo-crypto, kênh orders, cấu hình Firebase cho vn.campusbite.app và thông tin gửi FCM trong dự án Expo. Cấp GOOGLE_SERVICES_JSON khi build. Dùng projectId từ EAS hoặc EXPO_PUBLIC_EAS_PROJECT_ID. Dùng API thử có HTTPS, cấu hình EXPO_PUSH_ENABLED=true ở server. Không lưu khóa hay token trong repo.
2. Đăng xuất và đổi tài khoản khi có mạng và khi mất mạng. Khi có mạng, server xóa phiên và gỡ thiết bị. Nếu đăng xuất lúc mất mạng, phiên còn trên server nên thiết bị vẫn có thể nhận tin của tài khoản cũ cho đến khi đăng nhập lại.
3. Với từng vai trò, mở Thông báo đơn hàng → Bật thông báo. Thử cho phép và từ chối trên API 33. Khi bị từ chối, hộp thư và xem đơn vẫn hoạt động. Bật lại trong Cài đặt rồi quay về app để đăng ký lại.
4. Tạo đơn cho quán, thử lần lượt nhận với ETA 20 phút, giao, báo tới. Dùng đơn khác để thử từ chối. Kiểm tra khi đang mở, chạy nền, và sau khi đóng app rồi chạm tin. So sánh với API, thử hai lần cùng eventId và thử chạm tin cũ sau khi đổi tài khoản.
5. Ghi phiên bản, thời điểm, trạng thái quyền và kết quả. Che thông tin cá nhân, UUID, token và dữ liệu thanh toán khi đính kèm bằng chứng. Chỉ nghiệm thu sau khi kiểm tra thiết bị và tích hợp phiên thật.
