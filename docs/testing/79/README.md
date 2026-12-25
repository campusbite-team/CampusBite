# Thống nhất câu chữ, định dạng và hộp thoại (#79)

Ngày 2026-12-23, máy ảo Pixel 8 Android 15, API `https://api.campusbite.thoint.site`. Bản thử thay phần JavaScript trên APK của #84. Chưa thử trên điện thoại thật.

Một đơn QR đi từ lúc đặt đến hoàn tất ở cả hai vai trò:

- Tiền ghi `1.050.000đ`, giờ ghi `22:51` cho đơn trong ngày và `11:00, 10/12/2026` cho đơn cũ ở mọi màn đã mở.
- Trạng thái và cách thanh toán giống nhau ở sinh viên và quán.
- Hủy đơn, xóa giỏ, đăng xuất, từ chối đơn, kiểm tra tiền, xác nhận đã tới và bàn giao dùng chung một kiểu hộp thoại.
- Quán báo chưa nhận được tiền kèm lý do: server lưu đúng lý do, sinh viên báo chuyển lại được.

`mobile/test/dialog-format.test.ts` kiểm tra cách ghi giờ và kết quả trả về của hộp thoại.

| Hủy đơn | Đăng xuất | Danh sách đơn | Quán kiểm tra tiền | Quán gọi khách |
| --- | --- | --- | --- | --- |
| ![Hộp thoại hủy đơn](cancel.png) | ![Hộp thoại đăng xuất](sign-out.png) | ![Danh sách đơn](orders.png) | ![Quán kiểm tra tiền](shop-check-payment.png) | ![Nút gọi khách](shop-call.png) |
