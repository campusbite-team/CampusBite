# Công tắc nhận đơn của quán (#78)

Ngày 2026-12-23, máy ảo Pixel 8 Android 15, API `https://api.campusbite.thoint.site`. Quán mẫu đã mở lại sau khi chạy. Bản thử giữ phần native của v0.1.0 và thay phần JavaScript.

| Ca thử                                               | Kết quả                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ |
| Quán tắt rồi bật "Nhận đơn"                          | Trạng thái trên app và server cùng đổi                                         |
| Đóng app khi quán đang tạm đóng rồi mở lại           | Công tắc vẫn tắt                                                               |
| Gạt công tắc khi mất mạng                            | Báo lỗi, giữ trạng thái cũ, server không đổi. Có mạng rồi gạt lại thì lưu được |
| Chạm công tắc hai lần liền                           | Trạng thái chỉ đổi một lần                                                     |
| Sinh viên quay về Khám phá sau khi quán đóng hoặc mở | Danh sách tự cập nhật, không cần kéo                                           |
| Sinh viên mở chi tiết quán đang tạm đóng             | Hiện "Tạm đóng"                                                                |
| Tổng quan và tab Báo cáo                             | Không còn ô "Doanh thu". Báo cáo ghi "sắp có"                                  |

Server chặn đơn mới khi quán đóng (`SHOP_CLOSED`) đã có trong `backend/test/checkout.integration.mjs`.

| Đang nhận đơn                        | Tạm đóng                          | Mất mạng khi lưu                      | Sinh viên thấy                                      | Báo cáo                    |
| ------------------------------------ | --------------------------------- | ------------------------------------- | --------------------------------------------------- | -------------------------- |
| ![Quán đang nhận đơn](shop-open.png) | ![Quán tạm đóng](shop-closed.png) | ![Lỗi khi mất mạng](shop-offline.png) | ![Danh sách quán của sinh viên](student-closed.png) | ![Tab Báo cáo](report.png) |
