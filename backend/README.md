# CampusBite API (NestJS)

API MVP cho CampusBite, chia **2 nhóm collection**: `Khách hàng (Sinh viên)` và `Cửa hàng`.
Swagger UI có **Try it out** để gọi API trực tiếp tại `/docs`.

## Chạy local

```bash
npm install
npm run build
npm start          # http://localhost:3000/docs
```

## Public link (Cloudflare quick tunnel)

```bash
./cloudflared.exe tunnel --url http://localhost:3000 --no-autoupdate
```

In ra URL dạng `https://<random>.trycloudflare.com` → mở `<url>/docs`.
Quick tunnel không đảm bảo uptime, URL đổi mỗi lần chạy lại và chết khi tắt máy.

## Endpoints (`/api/v1`)

Khách hàng:

| Method | Path | Mô tả |
|---|---|---|
| GET | `/restaurants` | Danh sách quán (`q`, `area`, `openOnly`) |
| GET | `/restaurants/{id}` | Chi tiết quán + thực đơn |
| GET | `/restaurants/{id}/dishes` | Thực đơn |
| POST | `/orders` | Tạo đơn |
| GET | `/orders/{id}` | Xem đơn + lịch sử trạng thái |
| POST | `/orders/{id}/cancel` | Huỷ đơn (chỉ PENDING) |

Cửa hàng (`shopId` demo: `R01`, `R02`, `R03`):

| Method | Path | Mô tả |
|---|---|---|
| GET | `/shops/{shopId}/summary` | Số liệu trong ngày |
| GET | `/shops/{shopId}/orders` | Đơn của quán (`status`) |
| POST | `/shops/{shopId}/orders/{id}/accept` | PENDING → ACCEPTED |
| POST | `/shops/{shopId}/orders/{id}/reject` | PENDING → REJECTED (kèm `reason`) |
| POST | `/shops/{shopId}/orders/{id}/ready` | ACCEPTED → READY |
| POST | `/shops/{shopId}/orders/{id}/complete` | READY → COMPLETED |
| GET | `/shops/{shopId}/dishes` | Thực đơn của quán |
| POST | `/shops/{shopId}/dishes` | Thêm món |
| PATCH | `/shops/{shopId}/dishes/{id}` | Sửa món |
| PATCH | `/shops/{shopId}/status` | Mở/đóng cửa hàng |

Thao tác đơn của quán khác trả `403`. Dữ liệu in-memory, reset khi restart. Chưa có auth.
