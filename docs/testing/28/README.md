# Kiểm thử theo dõi đơn sinh viên (#28)

Từ tab Đơn hàng của sinh viên (`/student/orders`), mở một đơn bằng UUID. Khi tích hợp checkout, mở cùng route `/orders/[id]` với `id` do server trả về. Mã như CB8842 chỉ dùng để hiển thị. Mỗi kịch bản hủy, từ chối hoặc hoàn tất cần một đơn chờ riêng.

## Đã kiểm tra trên máy phát triển

- Chạy `pnpm check` tại thư mục gốc. Các ca của #28 nằm trong `mobile/test/tracking.test.ts`. Chạy riêng bằng `pnpm --dir mobile exec tsx --test test/tracking.test.ts`.
- Hai phiên Chrome độc lập cùng dùng một sinh viên thử, đọc qua NestJS và PostgreSQL riêng. Mô phỏng các bước của quán bằng cách cập nhật đơn thử theo mẫu COD trong `docs/api/openapi.yaml`. Hai phiên cùng hiện đủ năm mốc, ETA 20 phút và biên lai khi mở lại lịch sử.
- Dùng phản hồi API mô phỏng trên Expo web để kiểm tra hủy thành công, HTTP 409, HTTP 503, trở lại từ nền và lý do từ chối. [Ảnh xác nhận hủy](confirm.png) và [ảnh khi quán nhận trước](conflict.png) chỉ dùng đơn mẫu.

### Kiểm tra mobile với API thật

Sau khi build backend, chạy `pnpm test:integration` trên DB thử theo backend/README.md. Bài `mobile/test/tracking.integration.ts` gọi API NestJS trên localhost bằng chính orderList, orderDetail và cancelOrder của app. Đặt và hủy đơn thứ nhất, kiểm tra lịch sử và biên lai. Với đơn thứ hai, quán nhận trước. App nhận 409 INVALID_TRANSITION rồi tải PREPARING kèm ETA. Không cần giả lập PATCH cho bài này.

## Cần thử sau khi có #25 và app quán

Cài bản dev mới có NetInfo. Dùng hai thiết bị có tài khoản sinh viên và quán riêng, cùng trỏ tới môi trường kiểm thử. Ghi mã đơn mẫu, thời gian, trạng thái và kết quả thực tế. Không lưu token, số điện thoại hay thông tin cá nhân vào log.

| Thao tác | Kết quả cần thấy |
| --- | --- |
| Quán nhận đơn với ETA 20 phút, sau đó chuyển sang giao, tới nơi và hoàn tất. | Mã đơn và trạng thái khớp hai máy. Giờ dự kiến giữ nguyên khi tải lại. Khi tới nơi, Gọi quán mở trình quay số. Không thực hiện cuộc gọi thử đến số thật. |
| Sinh viên mở xác nhận hủy rồi chọn Giữ đơn. Sau đó xác nhận hủy lúc quán chưa nhận. | Lần đầu không gửi PATCH. Lần sau gửi một lần, đơn chuyển sang lịch sử sau khi server xác nhận. |
| Quán nhận ngay khi sinh viên xác nhận hủy. | Chỉ một thao tác thành công. Nếu quán thắng, sinh viên thấy thông báo, trạng thái mới và không còn nút hủy. |
| Quán từ chối và nhập lý do. | Sinh viên thấy đúng lý do, đơn nằm trong lịch sử. |
| Tắt mạng rồi mở lại, chuyển app sang nền và quay lại. | Màn hình giữ dữ liệu cuối kèm cảnh báo khi tải lỗi. Khi trở lại, app tải trạng thái mới. Không tự gửi lại PATCH. |
| Đóng app, mở lại cùng tài khoản, tìm đơn đã kết thúc. | Đúng biên lai và mã đơn. Không có lượt tải định kỳ mới khi đơn đã đóng. |

## Kiểm thử tự động cùng phía quán

Từ thư mục gốc, dùng PostgreSQL thử theo CONTRIBUTING.md, chạy `pnpm --dir backend build` rồi `pnpm test:integration`. Bài `mobile/test/tracking.integration.ts` dùng token thử của hai vai trò trên cùng NestJS. Quán đổi trạng thái và sinh viên tải lại từ API để đối chiếu lịch sử, ETA 20 phút, biên lai COD và lý do từ chối. Khi quán vừa nhận, hủy phải trả 409 và sinh viên lấy được trạng thái mới.

Bài thử mô phỏng lỗi mạng cho một lần đọc khi quán đã chuyển sang giao. Máy sinh viên giữ PREPARING và lấy lại DELIVERING ở lần đọc tiếp theo. Trước khi đọc ARRIVED, bài thử xóa cache để kiểm tra tải lại, rồi đối chiếu URI gọi quán. Hai phiên HTTP chưa kiểm tra được thao tác chuyển nền, mở lại app và trình quay số trên hai điện thoại.
