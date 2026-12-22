# Đăng ký tài khoản sinh viên (#81)

Ngày 2026-12-23, máy ảo Pixel 8 Android 15, API `https://api.campusbite.thoint.site`. Tài khoản thử đã xóa sau khi chạy. Bản thử giữ phần native của v0.1.0 và thay phần JavaScript.

| Ca thử                             | Kết quả                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Bỏ trống rồi bấm gửi               | Báo lỗi dưới từng ô, không gửi yêu cầu                                                                            |
| Bàn phím đang mở                   | Ô đang nhập và nút gửi không bị che                                                                               |
| Email đã dùng                      | Báo email đã có tài khoản, giữ nội dung đã nhập                                                                   |
| Mất mạng khi gửi                   | Báo chưa có kết nối, giữ nội dung đã nhập                                                                         |
| Chạm nút gửi ba lần liền           | Tạo một tài khoản, vào khu vực sinh viên                                                                          |
| Bấm Back sau khi đăng ký           | Không quay lại màn đăng ký                                                                                        |
| Đăng xuất rồi đăng nhập lại        | Vào được bằng tài khoản vừa tạo                                                                                   |
| Tạo xong nhưng chưa đăng nhập được | Màn đăng nhập điền sẵn email. Màn này được mở bằng deep link, còn nhánh lỗi chạy trong `mobile/test/auth.test.ts` |

| Lỗi từng ô                           | Bàn phím mở                             | Email đã dùng                              | Cần đăng nhập lại                                  |
| ------------------------------------ | --------------------------------------- | ------------------------------------------ | -------------------------------------------------- |
| ![Lỗi dưới từng ô](field-errors.png) | ![Bàn phím không che nút](keyboard.png) | ![Email đã có tài khoản](email-in-use.png) | ![Màn đăng nhập điền sẵn email](sign-in-again.png) |
