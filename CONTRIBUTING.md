# CampusBite — quy ước phát triển

Đây là công nghệ nhóm chọn cho ứng dụng, không phải danh sách công cụ đã cài. Bản NestJS demo không ràng buộc API mới. Khi đổi công nghệ, ghi lý do trong [thảo luận kiến trúc](https://github.com/campusbite-team/CampusBite/issues/11) và sửa hướng dẫn trong cùng PR.

## 1. Stack và trách nhiệm

| Phần | Chọn | Quy tắc sử dụng |
| --- | --- | --- |
| Repo | TypeScript, Node 22 LTS, pnpm 10.28.2 Workspaces | Khi thiết lập workspace, dùng một `pnpm-lock.yaml` ở root. Pin phiên bản qua `packageManager`. Không trộn npm/yarn trong workspace. |
| Mobile | React Native, Expo, Expo Router | Một app cho cả hai vai trò. Route chỉ đọc params và mở screen. Dùng Development Build, không dùng Expo Go vì cần native modules. |
| Dữ liệu | Axios, TanStack Query, Zustand | Axios vận chuyển HTTP; Query giữ dữ liệu server; Zustand giữ giỏ nháp và lựa chọn local, không sao chép đơn từ Query. |
| Form | React Hook Form + Zod | Báo lỗi tại trường; server vẫn phải kiểm tra lại. |
| API | NestJS, REST, OpenAPI 3, class-validator | Một backend chia module nghiệp vụ. [OpenAPI](docs/api/openapi.yaml) là chuẩn trao đổi; Swagger từ code phải khớp. |
| Lưu trữ | PostgreSQL + Prisma | Migration có review. Dùng transaction khi tạo đơn, ghi lịch sử và đổi trạng thái. Không trả bản ghi DB thẳng cho mobile. |
| Phiên | JWT access/refresh, Expo SecureStore | Access token trong RAM, refresh token trong SecureStore; xoay refresh token, thu hồi khi logout. Không lưu token trong Zustand persist. |
| Thiết bị | Expo Notifications, Firebase Analytics + Crashlytics | Push nhắc tải lại dữ liệu, không thay thế API. Chỉ ghi sự kiện ẩn danh; không gửi token, ghi chú, số điện thoại, địa chỉ hoặc payload đơn. |
| Kiểm tra và build | GitHub Actions CI, EAS Build Free | CI không gọi EAS. Build dev thủ công khi đổi thư viện hoặc cấu hình native, chia sẻ APK nội bộ. Cuối kỳ build một APK độc lập, không phải AAB, thử trên Android 13. Chưa tự động phát hành. |

## 2. Đặt code ở đâu?

Cấu trúc đề xuất cho chức năng nhận đơn:

```text
mobile/
  app/shop/orders/[id].tsx               route → screen (student/ hoặc shop/ theo vai trò)
  src/features/orders/
    screens/OrderScreen.tsx              render, xử lý thao tác
    components/OrderTimeline.tsx         UI riêng của đơn
    hooks/useAcceptOrder.ts              mutation, cập nhật cache
    api/orders.ts                        request/response theo OpenAPI
    model/order.ts                       kiểu và hàm chuyển đổi
    model/order.test.ts                  test đặt cạnh logic
  src/shared/api/client.ts               Axios, xác thực, chuẩn hóa lỗi
  src/shared/ui/                         UI dùng chung; token trong src/shared/theme.ts
  src/stores/cart.ts                     giỏ nháp theo tài khoản
backend/
  src/modules/orders/
    orders.module.ts                     khai báo provider và dependency
    orders.controller.ts                 route, guard, DTO → service
    dto/update-order.dto.ts              validation đầu vào
    orders.service.ts                    quyền sở hữu, ETA, chuyển trạng thái
    orders.repository.ts                 truy vấn Prisma, ghi có điều kiện
    orders.service.spec.ts               test nghiệp vụ
  src/common/                            guard, exception filter dùng chung
  prisma/                                schema và migration
  test/                                  integration test API với DB thử
```

Không gọi Axios trong component, không gọi Prisma từ controller. Module khác dùng API công khai của module sở hữu dữ liệu, không import repository nội bộ. Chỉ đưa code vào `shared`/`common` khi có nhiều nơi dùng. Không tạo lớp chỉ để chuyển tiếp tham số.

## 3. Naming và style

| Đối tượng | Dùng | Tránh |
| --- | --- | --- |
| Component, file JSX, type, class | `OrderCard.tsx`, `OrderStatus`, `UpdateOrderDto` | `order_card.tsx`, `IOrderStatus` |
| Hook, hàm, biến, boolean | `useOrder.ts`, `acceptOrder`, `etaMinutes`, `isAvailable`, `canCancel` | `getData`, `flag`, `available_yn` |
| Thư mục, file thường, test | `pickup-points/`, `order-total.ts`, `order-total.test.ts` | `OrderHelpers/`, `utils2.ts` |
| Hằng số, giá trị enum | `MAX_ORDER_ITEMS`, `PREPARING` | `max_items`, `preparing` |
| API, JSON, DB | `/pickup-points`, `deliveryFee`, `delivery_fee` qua Prisma `@map` | động từ CRUD trong URL, trả tên cột DB cho UI |

Giữ quy ước tên file đặc biệt của Expo Router. Với code mới dùng TypeScript strict, `unknown` + narrowing thay `any`, `import type` cho type. Không tắt rule cả file để qua CI. Trường optional vắng mặt khác với `null`; chỉ gửi `null` khi schema cho phép. Dùng `fee ?? defaultFee`, không dùng `fee || defaultFee` vì 0 là miễn phí.

Khi thiết lập môi trường, dùng ESLint 9 flat config (Expo cho mobile, typescript-eslint cho NestJS), `eslint-config-prettier` cuối cùng và Prettier 3: `tabWidth: 2`, `useTabs: false`, `singleQuote: true`, `semi: true`, `printWidth: 100`, `trailingComma: 'all'`, `endOfLine: 'lf'`. Import theo nhóm: side effects giữ nguyên thứ tự, thư viện, module nội bộ, relative. Loại `node_modules`, `.expo`, `dist`, `coverage`, Prisma client sinh tự động và vendor khỏi lint/format. Không format lại file không liên quan.

### Ví dụ xuyên suốt

Quán bấm nhận → `useAcceptOrder` gửi `PATCH /shops/me/orders/{orderId}` với `{"status":"PREPARING","etaMinutes":20}`. Controller xác thực DTO, service kiểm tra đơn thuộc quán và còn `PENDING`. Repository cập nhật có điều kiện và ghi lịch sử trong cùng transaction. Trả `etaAt` dạng ISO UTC; UI chuyển sang giờ địa phương. Không tự cộng lại 20 phút mỗi lần mở màn.

- Query key chứa chủ dữ liệu: `['orders', userId, orderId]`. Thành công thì cập nhật chi tiết và invalidate danh sách liên quan. Logout xóa cache, giỏ và đăng ký thiết bị của phiên cũ.
- Hiển thị riêng loading, rỗng, lỗi và dữ liệu cũ khi mất mạng. Đơn đang hoạt động: tải lại khi app về foreground hoặc nhận push; nếu polling thì dừng khi app chạy nền hoặc đơn kết thúc.
- Axios timeout mặc định 10 giây. GET thử lại tối đa hai lần cho lỗi mạng/5xx. Không retry tự động mutation. Chỉ một lần refresh đồng thời khi 401; nếu thất bại yêu cầu đăng nhập lại. Không phát lại lệnh ghi thiếu bảo vệ chống trùng.
- Xử lý theo `code`, không so chuỗi `message`. Ví dụ 409 `INVALID_TRANSITION`: tải lại đơn, không hiện thành công. 409 `TOTAL_CHANGED`: hiển thị tổng mới và yêu cầu xác nhận trước khi tạo yêu cầu mới.
- Dùng `.env.example` chỉ chứa tên biến và giá trị giả. `EXPO_PUBLIC_API_URL` là công khai; `DATABASE_URL`, khóa JWT, khóa ký và tài khoản dịch vụ chỉ ở môi trường phù hợp, không vào Git hay log.

### Tích hợp thực đơn, giỏ hàng và thanh toán

Các quy tắc sau áp dụng cho [API mới](docs/api/openapi.yaml), không phải server demo:

- Quán tải ảnh lên `POST /shops/me/dish-images` bằng `multipart/form-data` với trường `file`. Dùng `imageId` trong yêu cầu tạo hoặc sửa món. Món ẩn chỉ quán thấy; món hết vẫn hiện nhưng không chọn được. Khi tạm đóng quán, vẫn xử lý các đơn đã nhận.
- Trước khi đặt, gửi giỏ tới `POST /orders/preview`. Hiện giá từng dòng, phí và tổng do server trả về. Nếu quán đổi giá, lấy báo giá mới rồi yêu cầu người dùng xác nhận lại. Khi tắt phí chỉ gửi `{"deliveryFeeEnabled":false}` bằng `PATCH /shops/me/delivery-fee`, không gửi lại số tiền cũ.
- Danh sách quán, đơn và thông báo trả `{ items, nextCursor }`. Dùng `useInfiniteQuery` với `getNextPageParam: page => page.nextCursor ?? undefined`. Đưa tài khoản và bộ lọc vào query key; không nối trang của hai bộ lọc khác nhau.
- Nếu đơn có `version: 3`, gửi `If-Match: "3"` khi báo chuyển, xác nhận hoặc từ chối đối soát. Nếu nhận HTTP 412, tải lại đơn; không gửi lại thao tác cũ. Từ chối đưa thanh toán về chưa trả kèm lý do. Sinh viên có thể báo lại trên chính đơn đó. Không đổi mốc giao hàng.
- Khi nhận lỗi nhập liệu, dùng `errors[].field` để gắn lỗi vào React Hook Form. Không hiển thị token hoặc nội dung nhạy cảm khi khôi phục mật khẩu.

## 4. Kiểm tra trước PR

Từ root, chạy `pnpm install --frozen-lockfile` để cài dependency, sinh Prisma Client và kích hoạt hook Git. `pnpm check` kiểm tra format, lint, kiểu dữ liệu, OpenAPI và unit test. `pnpm contract` kiểm tra riêng đặc tả và ví dụ. Để xem tài liệu tương tác, chạy `pnpm exec redocly build-docs docs/api/openapi.yaml -o /tmp/campusbite-api.html` và mở file HTML.

Test tích hợp ghi dữ liệu. Dùng PostgreSQL local riêng, không dùng DB phát triển hoặc production. Với Docker Compose đã chạy theo README, tạo DB thử một lần rồi chạy:

```sh
docker compose exec postgres createdb -U campusbite campusbite_test
(
  export DATABASE_URL=postgresql://campusbite:localonly@127.0.0.1:55432/campusbite_test
  pnpm db:migrate && pnpm --dir backend build && pnpm test:integration
)
```

GitHub Actions chạy kiểm tra trên PR và push lên `main` với DB tạm, không gọi EAS hay phát hành. Thay `<dir>` bằng `backend` hoặc `mobile` để chạy riêng:

| Việc | Lệnh |
| --- | --- |
| Sửa format local | `pnpm --dir <dir> run format` |
| Kiểm tra không ghi file | `pnpm --dir <dir> run format:check` và `pnpm --dir <dir> run lint` |
| Kiểm tra kiểu | `pnpm --dir <dir> run typecheck` |
| Unit test, không watch | `pnpm --dir <dir> run test` |
| API integration, DB thử cô lập | `pnpm --dir backend run test:integration` |
| Biên dịch NestJS | `pnpm --dir backend run build` |
| Chạy app với APK dev đã cài | `pnpm --dir mobile exec expo start --dev-client` |

## 5. Git và review

Ví dụ #25: chuyển Project sang **In Progress**, tạo `feat/25-order-transitions` từ `main`, commit `feat(orders): validate ETA on acceptance`. Mở PR `feat(orders): nhận đơn kèm ETA`, ghi `Closes #25` trong body. Mở draft sớm nếu đổi hợp đồng; đánh dấu **Review** khi sẵn sàng. Không push thẳng main. Sau khi CI đạt và ít nhất một thành viên khác duyệt, squash merge và kiểm tra **Done**. Dùng `fix/`, `docs/`, `test/`, `ci/` tương tự. Không merge thay đổi phá tương thích trước khi cả người viết API và người dùng API thống nhất cách chuyển đổi.

Checklist để dán vào PR:

- [ ] Link issue, mô tả tác động và phần ngoài phạm vi. Nếu đổi API, sửa schema, ví dụ và thông báo cho người phụ trách hai phía.
- [ ] Ghi lệnh, thiết bị, ca thành công và lỗi, mong đợi/thực tế, link CI. Đính kèm ảnh đã ẩn thông tin cá nhân nếu đổi UI; giải thích khác biệt với A2.
- [ ] Không lộ secret, không trỏ test vào production. Người review kiểm tra quyền, dữ liệu cũ, retry và nhánh lỗi có liên quan.
- [ ] Với AI đáng kể, cập nhật `AI_ASSISTANCE.md`: module, công cụ, mức L0–L3 thực tế, người phụ trách, phần tự làm, bằng chứng kiểm chứng. Không ghi nhận review chưa diễn ra.
