# Nghiệm thu hai vai trên APK phát hành (#27, #28, #33)

Ngày 2026-12-22. Claude Code thao tác bằng `adb` theo yêu cầu của Nguyễn Hữu Thời, chưa có thành viên kiểm thử độc lập.

- **Thiết bị:** hai máy ảo Pixel 8, Android 15 chạy cùng lúc, một máy sinh viên và một máy quán. Chưa chạy trên điện thoại thật và Android 13.
- **App:** APK tải từ link phát hành `apk-main`. Ca từ chối và hai ca hủy chạy trên bản `a07ab61`. Sau đó cài đè bản `9b75a66` và chạy các ca còn lại.
- **API:** `https://api.campusbite.thoint.site`, hai tài khoản thử.

| Ca thử | Kết quả |
| --- | --- |
| Quán thấy đơn mới | Đơn mới nhất ở đầu, đủ món, số lượng, ghi chú, liên hệ, điểm nhận, tổng tiền, COD hoặc QR |
| Quán từ chối | Phải chọn lý do mới gửi được. Sinh viên tự thấy "Hết món" sau 11 giây |
| Sinh viên hủy ngay trước khi quán bấm nhận | Quán thấy "Trạng thái đơn đã thay đổi", đơn tải lại thành Đã hủy |
| Quán nhận ngay trước khi sinh viên xác nhận hủy | Đơn được giữ, sinh viên thấy "Không thể hủy vì đơn đã chuyển trạng thái" |
| Nhận đơn với ETA 20 phút | Hai máy cùng hiện 20:13 cho đơn nhận lúc 19:53 |
| Cài đè APK mới khi đơn đang nấu | Hai máy giữ phiên đăng nhập |
| Bấm "Bắt đầu giao" ba lần liền | Đơn chỉ sang Đang giao. Bước đã tới phải xác nhận trong hộp thoại |
| Sinh viên mất mạng khi quán chuyển bước | Giữ dữ liệu cũ kèm cảnh báo, có mạng lại thì cập nhật sau 4 giây |
| Quán mất mạng giữa hai bước, tắt app, mở lại | Nút bị khóa khi mất mạng, mở lại đơn vẫn ở Đang giao |
| Gọi điện khi đã tới | Hai máy mở trình quay số với đúng số, không tự gọi |
| Hai phiên quán cùng hoàn tất đơn COD | Một bên thành công, một bên nhận 409. Đơn có đúng 5 mốc, đã thanh toán, bộ đếm tăng 1 |
| Tắt app sinh viên, mở lại | Lịch sử có đủ đơn hoàn tất, đã hủy và bị từ chối |
| Đơn QR chưa trả tiền | App ẩn nút hoàn tất, API trả 409. Sau khi xác nhận tiền thì hoàn tất được |
| Danh sách quán khi mất mạng và khi không có đơn | Giữ danh sách cũ kèm cảnh báo. Không có đơn thì hiện "Chưa có đơn chờ" |

Phiên quán thứ hai và bước báo chuyển, xác nhận tiền QR được gọi thẳng qua API. Màn hình QR thuộc #34. Không ghi nhận crash nào trên hai máy.

| Quán từ chối | Quán nhận đơn đã hủy | Hủy muộn |
| --- | --- | --- |
| ![Sinh viên thấy lý do từ chối](rejected-student.png) | ![Quán thấy đơn đã đổi trạng thái](cancelled-shop.png) | ![Sinh viên không hủy được đơn đã nhận](late-cancel-student.png) |

| Mất mạng | Xác nhận đã tới | Hoàn tất |
| --- | --- | --- |
| ![Sinh viên xem dữ liệu cũ khi mất mạng](offline-student.png) | ![Hộp thoại xác nhận đã tới](arrival-confirm.png) | ![Quán hoàn tất đơn](completed-shop.png) |
