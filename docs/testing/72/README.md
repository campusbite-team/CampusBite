# Mã đơn ngắn, ảnh món, nhắc bật thông báo và đơn không thành (#72, #75, #76, #77)

Ngày 2026-12-23, máy ảo Pixel 6 Android 13 (API 33). App dùng phần JavaScript mới trên APK của #84, API chạy ở máy dev với PostgreSQL 16 riêng. Khi thử, ảnh được phục vụ từ `site/food/` trên máy dev vì GitHub Pages chưa có ảnh mới. Chưa thử trên điện thoại thật.

| Ca thử | Kết quả |
| --- | --- |
| Sinh trùng mã đơn (test tích hợp) | Đơn được tạo với mã khác, chỉ có một đơn. Trùng mãi thì dừng sau 5 lần |
| Mã ở theo dõi đơn, lịch sử, hộp thư, thẻ đơn của quán, nội dung chuyển khoản, màn kiểm tra tiền | Cùng một mã |
| Đơn cũ `CB8843` | Vẫn hiện trong hộp thư của quán với mã cũ |
| Ảnh ở Khám phá, chi tiết quán, chi tiết món, giỏ hàng, thực đơn của quán | Hiện đủ |
| Chạy lại seed trên DB có ảnh giữ chỗ (test tích hợp) | Chỉ thay ảnh giữ chỗ, giữ ảnh và mô tả quán đã sửa |
| Sau khi đặt đơn, bấm "Để sau", mở lại app và đặt đơn khác | Không hỏi lại |
| Bấm "Bật thông báo" rồi cho phép | Thẻ nhắc ẩn, thiết bị được đăng ký |
| Bấm "Bật thông báo" rồi từ chối, mở lại app | Vẫn theo dõi được đơn, không hỏi lại |
| Đã cho phép, sau đó tắt trong cài đặt máy | Thẻ nhắc có nút mở đúng trang cài đặt của app |
| Quán từ chối đơn | Lý do và nút "Chọn quán khác" ở đầu màn |
| Sinh viên hủy đơn | Nút "Về Khám phá" ở đầu màn |

Lỗi tìm thấy khi thử và đã sửa: cho phép thông báo xong, app ghi nhầm là "Để sau" nên không nhắc nữa nếu quyền bị tắt về sau. Hai ca từ chối và tắt trong cài đặt đã chạy lại trên bản cuối.

| Đơn mới | Bị từ chối | Đã hủy | Bị chặn thông báo |
| --- | --- | --- | --- |
| ![Đơn mới có thẻ nhắc](order.png) | ![Đơn bị từ chối](rejected.png) | ![Đơn đã hủy](cancelled.png) | ![Nhắc mở cài đặt](blocked.png) |

| Chi tiết quán | Tổng quan quán | Hộp thư quán | Kiểm tra tiền |
| --- | --- | --- | --- |
| ![Ảnh quán và món](shop.png) | ![Quán được nhắc bật thông báo](shop-home.png) | ![Mã đơn trong hộp thư](shop-inbox.png) | ![Mã đối chiếu](shop-check.png) |
