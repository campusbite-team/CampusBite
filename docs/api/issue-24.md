# Từ giỏ hàng đến đơn PENDING · #24

Mẫu cho #26 và đội quán dùng hai món của quán thứ nhất trong [seed thử](../../backend/prisma/seed.mjs). Đăng nhập bằng [tài khoản sinh viên](../../backend/README.md#đăng-nhập-trên-máy-dev), dùng `Authorization: Bearer <accessToken>` và `Content-Type: application/json`. Xem [OpenAPI](openapi.yaml) để lấy các ví dụ COD và QR.

## Báo giá và đặt món

1. Lấy điểm nhận từ `GET /api/v1/pickup-points`. Phí thực thu hiển thị tại `GET /api/v1/restaurants/{id}`. Tên và điện thoại lấy từ `GET /api/v1/me`.
2. Gửi JSON bên dưới **bỏ trường `expectedTotal`** tới `POST /api/v1/orders/preview`. HTTP 200 trả giá từng dòng và tổng. Với seed mới, 55.000 + 49.000 + 5.000 phí = **109.000đ**. Báo giá không giữ hàng.
3. Sau khi người dùng xác nhận, lấy `total` làm `expectedTotal`. Tạo một UUID cho lần đặt này và gửi tới `POST /api/v1/orders` với header `Idempotency-Key`, ví dụ `00000000-0000-4000-8000-000000000008`.

```json
{
  "restaurantId": "00000000-0000-4000-8000-000000000001",
  "pickupPointId": "00000000-0000-4000-8000-000000000002",
  "items": [
    { "dishId": "00000000-0000-4000-8000-000000000003", "quantity": 1, "note": "Không hành" },
    { "dishId": "00000000-0000-4000-8000-000000000004", "quantity": 1 }
  ],
  "expectedTotal": 109000,
  "paymentMethod": "COD"
}
```

4. HTTP 201 trả biên lai có `id`, `code`, `status`, `paymentMethod`, `paymentStatus`, giá, phí, liên hệ, điểm nhận và lịch sử. Đơn mới bắt đầu ở `PENDING`, `UNPAID`, version 1. Chỉ xóa giỏ khi đã nhận 201. Dùng `id` để theo dõi đơn và `code` để hiển thị. Với `paymentMethod: "QR"`, chưa mở QR lúc chờ quán nhận.
5. Đăng nhập bằng `shop1@example.invalid`, gọi `GET /api/v1/shops/me/orders?status=PENDING` và đối chiếu `id`, `code`, tổng và ghi chú của đơn vừa tạo trong `items`. Xem [cách nhận, từ chối hoặc hủy ở #25](issue-25.md).

## Khi mất phản hồi hoặc giỏ thay đổi

Giữ khóa cùng tài khoản và nội dung yêu cầu đến khi biết kết quả. Nếu mất phản hồi, gửi lại cùng khóa và JSON. Hai yêu cầu đồng thời cũng nhận 201 cùng một đơn. API trả trạng thái hiện tại của đơn, kể cả khi quán đã đóng cửa hay đổi thực đơn. Dùng khóa mới khi người dùng sửa giỏ, đổi cách thanh toán, xác nhận giá mới hoặc chủ động đặt thêm đơn giống hệt.

| HTTP | Mã lỗi | Cách xử lý |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Hiện lỗi theo `errors[].field`, chẳng hạn `items.0.quantity`, `pickupPointId`, `customer.phone` hoặc `Idempotency-Key`. |
| 404 | `NOT_FOUND` | Quán không tồn tại. Chọn lại quán. |
| 409 | `DISH_UNAVAILABLE` | Đánh dấu các món trong `dishIds`, giữ các món còn lại. Món ẩn và hết dùng cùng mã. |
| 409 | `SHOP_CLOSED` | Giữ giỏ và báo quán chưa nhận đơn. |
| 409 | `TOTAL_CHANGED` | Hiện `currentTotal`, gọi lại preview và chờ người dùng xác nhận. |
| 409 | `KEY_REUSED` | Khóa đã tạo một đơn có nội dung khác. Kiểm tra đơn trước, tránh tự tạo khóa mới rồi gửi lại. |

Ví dụ khi món đầu tiên vừa hết

```json
{
  "code": "DISH_UNAVAILABLE",
  "message": "Món vừa hết",
  "dishIds": ["00000000-0000-4000-8000-000000000003"]
}
```
