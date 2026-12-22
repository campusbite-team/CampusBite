# Mở QR sau khi nhận đơn và đối soát thủ công · #29

Tài liệu tích hợp cho [mobile #34](https://github.com/campusbite-team/CampusBite/issues/34) (S09Q, S07W, H11, S09P). Đường dẫn gốc `/api/v1`. Dùng [phiên #18](issue-18.md) đúng vai trò và dữ liệu từ [OpenAPI 1.1.0](openapi.yaml). **Đây là luồng đối soát thử nghiệm (`testOnly: true`), không chuyển tiền thật.**

## Các endpoint theo vai trò

| Vai trò | Method & Path | Header / Body | Kết quả |
| --- | --- | --- | --- |
| `STUDENT` | `GET /orders/{orderId}/payment` | Bearer token (không dùng `If-Match`) | `200` · `Payment` (5 trường, `Cache-Control: private, no-store`) |
| `STUDENT` | `POST /orders/{orderId}/payment/report` | `If-Match: "<version>"`, không body | `200` · `Order` (`UNPAID → REPORTED`) |
| `SHOP` | `POST /shops/me/orders/{orderId}/payment/confirm` | `If-Match: "<version>"`, không body | `200` · `Order` (`REPORTED → PAID`, lưu người & giờ xác nhận) |
| `SHOP` | `POST /shops/me/orders/{orderId}/payment/reject` | `If-Match: "<version>"`, `{"reason":"..."}` | `200` · `Order` (`REPORTED → UNPAID`, lưu `paymentRejectionReason`) |

## Quy tắc nghiệp vụ cho #34

- **Tách riêng thanh toán và giao món:** `report`, `confirm` và `reject` chỉ cập nhật `paymentStatus`, `paymentRejectionReason` (nếu có), `version` và `updatedAt`; không thay đổi `status` hoặc `history`.
- **Điều kiện mở QR (`GET /orders/{orderId}/payment`):** chỉ trả `200` cho **chủ đơn** khi `paymentMethod === "QR"`, `status` thuộc `PREPARING | DELIVERING | ARRIVED` và `paymentStatus !== "PAID"`. Đơn `COD`, `PENDING`, `CANCELLED`, `REJECTED`, `COMPLETED` hoặc đã `PAID` đều trả `409 PAYMENT_CONFLICT`.
- Khi quán nhận đơn `QR` (`PENDING → PREPARING`), backend tự tạo bản ghi `Payment` trong cùng transaction với `amount = order.total`, `reference = order.code`, `qrPayload = "CAMPUSBITE-TEST:" + order.code` và `testOnly: true`. *(Các đơn seed cũ như `CB8843` giữ nguyên `qrPayload` đã lưu.)*
- Với đơn cũ đã nhận và chưa có bản ghi `Payment`, `GET /payment` lấy mã và số tiền đã lưu trên đơn để trả cùng một QR thử qua các lần đọc. Lần xác nhận sẽ tạo bản ghi cùng người và thời điểm xác nhận trong một transaction.
- Khi `paymentStatus === "REPORTED"`, sinh viên vẫn đọc lại được `GET /orders/{orderId}/payment` để hiển thị số tiền và mã đối chiếu trên màn chờ `S07W`.
- Màn sinh viên lấy tên quán từ `Order.restaurantName` của cùng `orderId`. Màn H11 dùng `Order.code` và `Order.total` để đối chiếu với `Payment.reference` và `Payment.amount`. `Payment` chỉ mang thông tin giao dịch thử, và `qrPayload` chỉ dùng để dựng mã QR thử.
- **Hoàn tất đơn:** `PATCH /shops/me/orders/{orderId}` với `{"status":"COMPLETED"}` vẫn bị chặn `409 INVALID_TRANSITION` nếu đơn QR chưa `PAID`.
- **Kiểm soát đồng thời (`If-Match`):** mọi lệnh ghi bắt buộc gửi `If-Match` là `version` hiện tại đặt trong dấu nháy kép (ví dụ `"2"`). Khi nhận `412 STALE_ORDER`, **tải lại chi tiết đơn** trước khi thao tác tiếp, không tự gửi lại yêu cầu cũ.
- **Lặp và đảo trạng thái:**
  - `report` khi đang `REPORTED` (cùng `version`) trả `200` với đơn hiện tại, không tăng `version`.
  - `confirm` khi đã `PAID` (cùng `version`) trả `200` với đơn hiện tại, không tăng `version`.
  - `reject` không nhận đơn `UNPAID` hoặc đã `PAID` (`409 PAYMENT_CONFLICT`). Sau khi bị từ chối, sinh viên có thể báo lại (`report`) trên cùng đơn với `version` mới nhất; lần `report` mới sẽ xóa `paymentRejectionReason`.
  - `confirm` và `reject` tạo thông báo `PAYMENT_CONFIRMED`, `PAYMENT_REJECTED` cho chủ đơn trong cùng giao dịch (#65). Thông báo không chứa lý do hay số tiền.
  - Khi quán xác nhận và từ chối đồng thời cùng `If-Match`, chỉ một yêu cầu thành công (`200`), yêu cầu còn lại nhận `412 STALE_ORDER` kèm `currentVersion`.

## Ví dụ phản hồi

### 1. Sinh viên lấy mã QR (`GET /api/v1/orders/{orderId}/payment` · `200`)

```json
{
  "orderId": "00000000-0000-4000-8000-000000000006",
  "amount": 109000,
  "reference": "CB8843",
  "qrPayload": "CAMPUSBITE-TEST:CB8843:109000",
  "testOnly": true
}
```

### 2. Sinh viên báo đã chuyển (`POST /api/v1/orders/{orderId}/payment/report` · `If-Match: "2"` · `200`)

```json
{
  "id": "00000000-0000-4000-8000-000000000006",
  "code": "CB8843",
  "restaurantId": "00000000-0000-4000-8000-000000000001",
  "restaurantName": "Bún bò O Xuân",
  "shopPhone": "0000000001",
  "customer": { "name": "Sinh viên thử", "phone": "0000000000" },
  "pickupPoint": { "id": "00000000-0000-4000-8000-000000000002", "name": "Cổng B2 · KTX khu B" },
  "items": [
    {
      "dishId": "00000000-0000-4000-8000-000000000003",
      "name": "Bún bò đặc biệt",
      "unitPrice": 55000,
      "quantity": 1,
      "note": "Không hành"
    },
    {
      "dishId": "00000000-0000-4000-8000-000000000004",
      "name": "Bún bò",
      "unitPrice": 49000,
      "quantity": 1
    }
  ],
  "subtotal": 104000,
  "deliveryFee": 5000,
  "total": 109000,
  "paymentMethod": "QR",
  "paymentStatus": "REPORTED",
  "status": "PREPARING",
  "etaAt": "2026-12-10T04:21:00.000Z",
  "createdAt": "2026-12-10T04:00:00.000Z",
  "updatedAt": "2026-12-10T04:03:00.000Z",
  "version": 3,
  "history": [
    { "status": "PENDING", "at": "2026-12-10T04:00:00.000Z" },
    { "status": "PREPARING", "at": "2026-12-10T04:01:00.000Z" }
  ]
}
```

### 3. Quán báo chưa nhận được tiền (`POST /api/v1/shops/me/orders/{orderId}/payment/reject` · `If-Match: "3"` · `200`)

Body gửi:

```json
{ "reason": "Quán chưa thấy giao dịch có mã này." }
```

Phản hồi `200` (trích các trường thay đổi — `status` và `history` giữ nguyên):

```json
{
  "paymentMethod": "QR",
  "paymentStatus": "UNPAID",
  "paymentRejectionReason": "Quán chưa thấy giao dịch có mã này.",
  "status": "PREPARING",
  "version": 4,
  "updatedAt": "2026-12-10T04:05:00.000Z"
}
```

### 4. Quán xác nhận đã nhận tiền (`POST /api/v1/shops/me/orders/{orderId}/payment/confirm` · `If-Match: "5"` · `200`)

Phản hồi `200` (trích các trường thay đổi — `status` và `history` giữ nguyên, `confirmedAt` và `confirmedById` lưu nội bộ trong bảng `Payment`, không trả ra `GET /payment`):

```json
{
  "paymentMethod": "QR",
  "paymentStatus": "PAID",
  "status": "PREPARING",
  "version": 6,
  "updatedAt": "2026-12-10T04:08:00.000Z"
}
```

## Xử lý lỗi theo `code`

| HTTP | `code` | Ví dụ / Cách xử lý |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | `orderId` không phải UUID, `If-Match` thiếu dấu nháy kép, hoặc `reason` rỗng/quá 200 ký tự. Xem `errors[].field`. |
| 401 | `UNAUTHENTICATED` | Thiếu hoặc hết hạn Bearer token. Thử refresh một lần theo [issue-18](issue-18.md). |
| 403 | `FORBIDDEN` | Sai vai trò hoặc truy cập đơn của sinh viên/quán khác. |
| 404 | `NOT_FOUND` | Không tìm thấy đơn hàng. |
| 409 | `PAYMENT_CONFLICT` | Đơn `COD`, chưa được quán nhận (`PENDING`), đã hủy/từ chối/hoàn tất, hoặc trạng thái thanh toán không hợp lệ (ví dụ từ chối đơn `UNPAID` hoặc đã `PAID`). |
| 412 | `STALE_ORDER` | `If-Match` khác `version` hiện tại; đọc `currentVersion` và tải lại đơn. |

Ví dụ `412 STALE_ORDER`:

```json
{
  "code": "STALE_ORDER",
  "message": "Đơn đã thay đổi. Tải lại trước khi tiếp tục.",
  "currentVersion": 4
}
```
