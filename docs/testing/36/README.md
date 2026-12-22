# Nghiệm thu bản phát hành v0.1.0 (#36)

Ngày 2026-12-22. Claude Code thao tác bằng `adb` theo yêu cầu của Nguyễn Hữu Thời, chưa có thành viên kiểm thử độc lập. Chưa thử trên điện thoại thật.

- **Bản phát hành:** [v0.1.0](https://github.com/campusbite-team/CampusBite/releases/tag/v0.1.0), commit `e6258c2`, versionCode 22. SHA-256 của APK: `8af01957ef8d791c824ffc2aa8dd3aef2f23ec87a1df6d0e6ad46a9355f3d11d`.
- **Thiết bị:** hai máy ảo Android 15 (API 35), một máy sinh viên và một máy quán.
- **API:** `https://api.campusbite.thoint.site`, hai tài khoản thử.

## Chạy trên v0.1.0, tải từ link phát hành

| Ca thử                                               | Mong đợi                                           | Thực tế                                                                                                   |
| ---------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Cài trên máy sạch, đăng nhập hai vai                 | Vào đúng màn hình từng vai                         | Đạt                                                                                                       |
| Cài đè lên bản thử cũ (versionCode 19)               | Cài được, cùng khóa ký                             | Đạt                                                                                                       |
| Bật quyền thông báo                                  | Cả hai máy báo đã bật                              | Đạt                                                                                                       |
| Thông báo khi app ở nền                              | Tới máy, chạm vào mở đúng đơn                      | Đạt ở cả hai vai, máy sinh viên nhận sau 2,7 giây                                                         |
| COD đủ 5 mốc                                         | Hoàn tất, đã thanh toán                            | Đạt                                                                                                       |
| QR: báo chuyển, từ chối, báo lại, xác nhận, hoàn tất | Lý do được lưu, đơn hoàn tất sau khi xác nhận tiền | Đạt                                                                                                       |
| Từ chối đối soát khi bàn phím đang mở                | Bấm một lần là gửi                                 | Đạt, lỗi này được sửa trong #69                                                                           |
| Số liệu Firebase                                     | Đúng phiên bản và nhãn                             | DebugView nhận 92 sự kiện, số lượng từng loại khớp nhật ký trên máy. Phiên bản `0.1.0`, nhãn `production` |

## Chạy trên bản ứng viên `2340980`

App trong v0.1.0 chỉ khác bản này một dòng sửa ở #69, nên các ca sau không chạy lại.

| Ca thử                                     | Mong đợi                     | Thực tế                                                |
| ------------------------------------------ | ---------------------------- | ------------------------------------------------------ |
| Quán từ chối đơn                           | Sinh viên thấy lý do         | Đạt, "Hết món" hiện sau 5 giây                         |
| Sinh viên hủy đơn                          | Đơn chuyển sang Đã hủy       | Đạt                                                    |
| Món hết khi đang thanh toán                | Báo hết món, không tạo đơn   | Đạt                                                    |
| Mất mạng khi đặt, tắt app, mở lại, gửi lại | Giữ giỏ hàng, chỉ có một đơn | Đạt                                                    |
| Từ chối quyền thông báo                    | Vẫn xem được đơn và hộp thư  | Đạt                                                    |
| Bật lại quyền sau khi từ chối              | Nhận được thông báo          | App báo đã bật. Tin tới sau 1,6 giây, xem ghi chú dưới |

Ở ca cuối, hai lần gửi đầu không tới vì hai máy ảo được mở từ cùng một ảnh đĩa nên trùng định danh thiết bị, và FCM báo thiết bị chưa đăng ký. Khi chỉ còn một máy, xóa dữ liệu app và cấp quyền lại thì nhận được. Lượt v0.1.0 dùng hai máy ảo có định danh khác nhau.

Không ghi nhận crash trong nhật ký hai máy ở lượt v0.1.0.

## Việc còn lại

- #65: sinh viên chưa nhận thông báo khi quán xác nhận hoặc từ chối tiền QR. App vẫn tự cập nhật khi đang mở đơn.
- Cần một thành viên cài thử trên điện thoại thật.

| Thông báo                                                      | Biên lai COD                             | Mã QR                               |
| -------------------------------------------------------------- | ---------------------------------------- | ----------------------------------- |
| ![Sinh viên nhận thông báo quán đã nhận đơn](push-student.png) | ![Biên lai đơn COD](receipt-student.png) | ![Mã QR thử nghiệm](qr-student.png) |

| Từ chối đối soát                                        | Hết món                                              | Gửi lại sau khi mất mạng                              |
| ------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------- |
| ![Quán nhập lý do từ chối đối soát](qr-reject-shop.png) | ![Món hết khi đang thanh toán](sold-out-student.png) | ![Màn gửi lại sau khi mở lại app](resend-student.png) |
