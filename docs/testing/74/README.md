# Nghiệm thu nhắc thanh toán QR (#74)

Phạm vi F07, US-ST03, S09Q và S07. Dùng tài khoản sinh viên và quán do seed cấp trên PostgreSQL 16 thử nghiệm cô lập. Mã QR chứa dữ liệu thử `CAMPUSBITE-TEST`.

## Kết quả tự động

| Ca thử                                   | Mong đợi                                                      | Thực tế                                                                                                                                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kiểm tra dự án                           | Format, lint, kiểu dữ liệu, OpenAPI và unit test đạt          | `pnpm check` đạt 97 test mobile và 13 test backend.                                                                                                                                                           |
| Quán nhận đơn QR đang chờ                | Số tiền và nút **Xem mã QR** xuất hiện ở đầu trang            | Chrome với khung nhìn 393 × 700 và API NestJS. Nút hiện trọn trong khung nhìn đầu tiên, trên chi tiết và tiến trình.                                                                                          |
| Sao chép từng trường                     | Hai nút sao chép đúng giá trị và báo hoàn tất                 | Chrome đọc lại clipboard được `115000` và mã đơn thử tương ứng.                                                                                                                                               |
| Đối soát hai vai                         | Báo chuyển → chờ đối soát → từ chối → báo lại → quán xác nhận | Hai phiên Chrome và API thật đạt. Kiểm tra thêm lỗi HTTP 503, HTTP 412, giữ lý do đang nhập trong lúc polling và giữ `PAID` khi mở lại đơn.                                                                   |
| COD, chờ quán nhận, từ chối hoặc hủy đơn | Ẩn nút **Xem mã QR**                                          | Đạt trên Chrome. Unit test bao phủ các trạng thái đơn và thanh toán còn lại.                                                                                                                                  |
| Xuất PNG                                 | Lưu được ảnh hoặc chia sẻ sau khi lưu thất bại                | Sáu ca với module thiết bị giả lập đạt, gồm Android 13 lưu không xin quyền đọc, từ chối quyền ghi trên Android cũ, chia sẻ sau khi từ chối, lỗi lưu, chia sẻ không khả dụng và đóng hộp thoại trong khi xuất. |

Khi giả lập mất mạng, nút QR bị khóa và khả dụng lại khi có mạng. Khi chặn cả hai cách ghi clipboard của Expo trên Chrome, hộp QR hiển thị hướng dẫn chạm giữ để sao chép số tiền.

### Ảnh từ phiên thử Chrome

| Nhắc trả tiền ngay đầu màn                       | Hai thao tác sao chép trên hộp QR                         |
| ------------------------------------------------ | --------------------------------------------------------- |
| ![Chi tiết đơn QR chưa thanh toán](reminder.png) | ![Hộp thanh toán QR với hai nút sao chép](student-qr.png) |

## Kiểm tra APK Android

Metro đã xuất được bundle Android và Expo đã sinh cấu hình native. Cần dùng APK có hai module native mới để kiểm tra trên Pixel 6 Android 13.

1. Dùng hai tài khoản thử, để quán nhận đơn QR và kiểm tra sinh viên thấy số tiền cùng nút QR ngay khi mở đơn.
2. Chọn **Lưu ảnh QR**, tìm PNG trong thư viện và đọc ảnh bằng trình quét QR để đối chiếu payload thử. Chọn **Chia sẻ ảnh QR** và mở được PNG từ ứng dụng nhận tệp.
3. Kiểm tra khi thư viện báo lỗi lưu. Với thiết bị Android cũ có hỏi quyền ghi, thử từ chối quyền và xác nhận chia sẻ hoặc sao chép vẫn dùng được.
4. Kiểm tra báo chuyển, quán từ chối đối soát, sinh viên báo lại và quán xác nhận. Ghi phiên bản thiết bị, kết quả thực tế và SHA-256 của APK vào PR.
