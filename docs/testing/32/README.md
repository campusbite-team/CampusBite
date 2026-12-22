# #32 · Đo lượt đặt và lỗi API

## Nối vào #26

Đo API đã gắn vào instance Axios chung trong `mobile/src/shared/api/client.ts`. Đo đặt món nằm ở `mobile/src/features/checkout/submit.ts`. Màn S06 thật của #26 chưa có trên main. Ví dụ ghép vào phần điều phối của màn đó

```ts
// Khi người dùng vào bước xác nhận món, tạo một lần và giữ ngoài vòng render.
const attempt = beginCheckout(pending?.analyticsReference);
// Lưu attempt.reference cùng bản nháp cần khôi phục. Gọi lại submit trên cùng attempt khi retry.
const response = await attempt.submit(body, {
  headers: { Authorization: 'Bearer ' + accessToken, 'Idempotency-Key': idempotencyKey },
});
```

Chỉ truyền lại reference do hàm trả về. Khi mất phản hồi, giữ nguyên khóa HTTP và body theo contract. Sau khi sửa giỏ hoặc xác nhận lại giá, dùng khóa HTTP mới theo #24. Không phát lại sự kiện bắt đầu khi người dùng vẫn ở cùng lượt. Khi bỏ hẳn, hoàn tất hoặc đổi tài khoản, bỏ reference cũ. Bộ đo không lưu giỏ, tự gửi lại đơn hay thay thế kiểm tra nghiệp vụ của server.

| Sự kiện | Khi ghi | Trường riêng |
| --- | --- | --- |
| checkout_started | Vào xác nhận lần đầu, kể cả khi chưa gửi | attempt_id ngẫu nhiên |
| order_created | POST /orders trả 201 có ID, thời gian và trạng thái hợp lệ | Cùng attempt_id |
| api_call | Mỗi kết quả HTTP hoặc lỗi Axios có config, tính cả các lần thử lại | endpoint theo danh sách cố định và outcome |

Tất cả sự kiện có build_version và traffic. Không truyền URL, query, mã đơn, khóa HTTP, tài khoản, token, ghi chú, nội dung thanh toán hoặc thông tin nhận hàng. Lỗi SDK không được chặn đặt món. Phân nhóm theo kết quả HTTP, chưa bao gồm lỗi parse dữ liệu sau Axios, yêu cầu bị chặn trước Axios hoặc fetch riêng.

## Kiểm tra

Chạy `pnpm --dir mobile exec tsx --test test/analytics.test.ts` và `pnpm check`. Bộ test dùng máy chủ HTTP loopback, mô phỏng lỗi và bộ thu trong bộ nhớ. Đã thử thêm trên NestJS demo của main tại 3c902e3 bằng dữ liệu thử. Ghi nhận 3 lượt bắt đầu, 1 đơn được xác nhận, 2 lượt gọi gồm 1 thành công và 1 mất kết nối. Lượt bỏ dở chưa gọi API. Không suy ra tỷ lệ thực tế từ ba ca này.

## Android và Firebase

- Dùng project Firebase thử cho build thử, project riêng cho phát hành. Cấp GOOGLE_SERVICES_JSON khi build, không đưa file vào Git. Build APK mới có expo-crypto và Firebase. Chưa cấu hình thì tắt gửi. Chỉ EAS_BUILD_PROFILE=production, có cấu hình và ngoài dev mới gửi nhãn production. Các bản có cấu hình còn lại dùng test, bản dev đang dùng cấu hình production không phát sự kiện tùy chỉnh.
- Mở [Firebase DebugView](https://firebase.google.com/docs/analytics/debugview) trên đúng thiết bị. Bật bằng `adb shell setprop debug.firebase.analytics.app vn.campusbite.app`. Mở lại app, thử tải danh sách quán, rồi sau khi ghép #26 chạy ba ca đặt thành công, bỏ dở, ngắt mạng. Kiểm tra nhãn môi trường, phiên bản và sự kiện. Tắt bằng `adb shell setprop debug.firebase.analytics.app .none.`. Không dựa vào chế độ debug để tách dữ liệu.
- Khi đã có [bảng xuất GA4](https://support.google.com/analytics/answer/7029846?hl=en), thay bảng và tham số trong [metrics.sql](metrics.sql). Chọn cùng khoảng ngày theo múi giờ của thuộc tính, traffic và phiên bản cho cả hai vế. Số mã khác nhau có đủ hai sự kiện chia số mã có bắt đầu. Tỷ lệ lỗi bằng số lỗi chia số lần gọi sau khi loại yêu cầu hủy. Không có mẫu số thì để trống. Xem riêng timeout, offline, server, auth và request.
- Kết quả thiếu sự kiện gửi muộn, lỗi SDK, phiên đổi bản hoặc hai sự kiện nằm hai phía ranh giới ngày. Cache 256 mã gần nhất ngăn ghi trùng trong tiến trình. Sau khi khởi động lại vẫn cần nhóm theo mã thay vì cộng tổng sự kiện. Chưa thực thi SQL trên dữ liệu xuất. Chưa dùng các số này để nghiệm thu bản phát hành.

### Kết quả trên Firebase thật

Ngày 2026-12-22, Claude Code chạy ba ca trên máy ảo Android 13 với APK build từ `0d74bd0` và API trên VPS. Số trên DebugView khớp với log của máy.

| Ca thử | checkout_started | order_created |
| --- | --- | --- |
| Vào xác nhận rồi quay lại | 1 | 0 |
| Đặt thành công | 1 | 1 |
| Mất mạng khi đang gửi, có mạng rồi bấm Gửi lại | 1 | 1 |

Ca thứ ba chỉ tạo một đơn và dùng cùng `attempt_id`. Các lần gọi lúc mất mạng được ghi là `offline`. Mọi sự kiện mang `traffic=test`, `build_version=0.1.0`, không có mã đơn hay thông tin cá nhân.

![Firebase DebugView](debugview.png)

## Đối chiếu với API tạo đơn #24

`pnpm test:integration` chạy `mobile/test/tracking.integration.ts` trên NestJS và PostgreSQL riêng. Bộ thu trong bộ nhớ chỉ quan sát lượt gửi đơn, không tính báo giá và các lượt theo dõi. Dùng `traffic=test` và `build_version=integration`. Dòng `PASS checkout metrics` xác nhận hai giai đoạn sau.

| Mẫu thử | Lượt bắt đầu | Lượt thành công | Lần gọi tạo đơn | Lỗi mạng |
| --- | --- | --- | --- | --- |
| Đặt thành công, bỏ dở, giả lập mất mạng | 3 | 1 | 2 | 1 |
| Gửi lại đơn thành công cùng khóa và mã lượt | 3 | 1 | 3 | 1 |

Tỷ lệ đặt thành công vẫn là 1/3. Tỷ lệ lỗi API đổi từ 1/2 thành 1/3 vì mỗi lần gửi lại là một lần gọi. Server phải trả cùng ID đơn. Đây là mẫu kiểm tra cách đếm, không gửi lên Firebase.
