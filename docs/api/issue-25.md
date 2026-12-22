# Xử lý và theo dõi đơn · #25

Dùng cho quán #27, #33 và sinh viên #28. Đường dẫn gốc `/api/v1`. Dùng [phiên #18](issue-18.md) của đúng vai trò. Tạo đơn thử bằng [mẫu #24](issue-24.md). Định dạng dữ liệu và ví dụ trả về nằm trong [OpenAPI](openapi.yaml).

## Đọc và cập nhật

- Quán dùng `GET /shops/me/orders?status=PENDING&limit=20`. Kết quả gồm `items` và `nextCursor`. Đơn mới nhất lên trước, nếu cùng thời gian thì sắp theo ID tăng dần. Có thể bỏ bộ lọc để lấy mọi trạng thái. Giữ nguyên tài khoản, quán và bộ lọc khi dùng `cursor`. Trang cuối có `nextCursor: null`.
- Quán dùng `GET` và `PATCH /shops/me/orders/{orderId}`. Sinh viên dùng `GET` và `PATCH /orders/{orderId}`. Dùng UUID `id` trong đường dẫn, dùng `code` để hiển thị. Không gửi mã quán hay chủ đơn trong body.
- Sau HTTP 200, dùng biên lai server trả về. Chỉ áp dụng phản hồi có `version` bằng hoặc mới hơn bản đã lưu của cùng đơn. Xem `history` để lấy thời điểm của từng mốc. Thao tác đối soát thanh toán cũng tăng `version` nên phiên bản có thể lớn hơn số sự kiện giao hàng.

| Từ | Người thao tác | JSON gửi bằng PATCH | Kết quả |
| --- | --- | --- | --- |
| PENDING | Quán | `{"status":"PREPARING","etaMinutes":20}` | Nhận đơn, chốt `etaAt` |
| PREPARING | Quán | `{"status":"DELIVERING"}` | Đang giao |
| DELIVERING | Quán | `{"status":"ARRIVED"}` | Đã đến điểm nhận |
| ARRIVED | Quán | `{"status":"COMPLETED"}` | Hoàn tất. COD ghi nhận PAID, QR phải PAID từ trước |
| PENDING | Quán | `{"status":"REJECTED","reason":"Hết món"}` | Từ chối, lý do nằm ở sự kiện cuối |
| PENDING | Chủ đơn | `{"status":"CANCELLED"}` | Hủy đơn |

Chỉ gửi `etaMinutes` khi nhận đơn. Chọn số nguyên 15, 20 hoặc 30. Server tính `etaAt` một lần từ thời điểm ghi sự kiện PREPARING. App hiển thị giờ địa phương từ mốc UTC này. Khi từ chối cần `reason` có nội dung, tối đa 200 ký tự. COMPLETED, REJECTED và CANCELLED là trạng thái kết thúc.

## Khi hai người thao tác cùng lúc

Nếu quán nhận trước khi sinh viên hủy, sinh viên nhận HTTP 409 với nội dung như sau.

```json
{
  "code": "INVALID_TRANSITION",
  "message": "Không thể chuyển trạng thái. Tải lại đơn.",
  "currentStatus": "PREPARING"
}
```

Nếu sinh viên hủy trước, quán nhận 409 với `currentStatus: "CANCELLED"`. Cả hai phía tải lại GET chi tiết và cập nhật danh sách. Tránh tự gửi lại PATCH. Khi đơn QR còn ARRIVED, tải lại cả `paymentStatus` trước khi hoàn tất.

- HTTP 400 `VALIDATION_ERROR` chỉ ra trường cần sửa trong `errors[].field`.
- HTTP 403 `FORBIDDEN` khi sai vai trò hoặc xử lý đơn của quán khác. Đọc chi tiết ngoài quyền và hủy đơn người khác trả HTTP 404 `NOT_FOUND`.
- `GET /shops/me` trả `restaurant` và `completedToday`. Đếm theo thời điểm sự kiện COMPLETED trong ngày tại Asia/Ho_Chi_Minh, kể cả đơn tạo từ hôm trước.

## Sự kiện bền vững cho #30

Giao dịch ghi đơn và `OrderEvent` cùng nhau. Mỗi mốc có một dòng, nhận diện bằng `(orderId, version)`. Worker của #41 đọc các dòng đã commit từ kết nối riêng. Giao dịch rollback và thao tác thua tranh chấp không tạo sự kiện. Bảng lịch sử giữ sự kiện qua lần khởi động lại API.

Worker dùng PENDING để báo quán có đơn mới, PREPARING, DELIVERING, ARRIVED và REJECTED để báo chủ đơn. Không gửi dữ liệu cá nhân hoặc ghi chú trong push. Gửi thông báo và xác minh trên thiết bị thuộc #30 và #35.
