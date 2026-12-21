# Sử dụng AI trong CampusBite

## Nền tảng phát triển, hợp đồng API và kiểm tra tự động

- Người phụ trách theo phân công: Nguyễn Hữu Thời. Công cụ: OpenAI Codex qua omp. Mức hiện tại của bản nháp: **L3 — phần lớn do AI tạo**. Đây không phải đánh giá toàn bộ dự án.
- Thành viên đã chọn công nghệ mobile/backend, pnpm, cách cấp tài khoản, hình thức thử QR, phí giao riêng từng quán và yêu cầu chỉ chạy CI. AI soạn đặc tả, quy ước, cấu hình workspace, mã kết nối và kiểm thử ban đầu.
- Phạm vi: `docs/api/`, `CONTRIBUTING.md`, README, cấu hình pnpm, Git hooks, `.github/workflows/ci.yml`, `mobile/`, cấu hình Docker, Prisma, điểm nhận và kiểm thử mới trong `backend/`. Bản demo API cũ không nằm trong đánh giá này.
- Kiểm chứng tự động: xem lệnh trong [quy ước phát triển](CONTRIBUTING.md) và log CI của PR. Tự động hóa không thay thế xác minh của sinh viên.
- Chưa ghi nhận review hay kiểm thử độc lập của thành viên. Trước khi dùng để nộp bài, từng người cần tự kiểm tra, chỉnh sửa và giải thích phần phụ trách; ghi lại thay đổi, kết quả thực tế, PR và mức tham gia đúng thực tế. Không nộp nguyên bản nháp do AI tạo làm bài của nhóm.

## Khung ứng dụng mobile (#17)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo** theo yêu cầu và thiết kế Figma của nhóm.
- Thành viên quyết định: lấy Figma làm chuẩn khoảng 90%, bám API contract thay vì backend demo, cho phép tạo thêm asset.
- Phạm vi: `mobile/app/`, `mobile/src/shared/` (theme, UI dùng chung, phân loại lỗi API, theo dõi mạng), `mobile/src/features/restaurants`, `profile`, `shop-home`, `pickup`, `mobile/test/`, ảnh trong `mobile/assets/images/` tải từ Figma của nhóm.
- Kiểm chứng: `pnpm check` (9 test mobile), xuất bundle Android bằng Expo, chạy bản web với mock theo contract và so ảnh chụp với Figma; build APK dev mới (có NetInfo native) và chạy trên máy ảo Android 15 với mock theo contract: màn Khám phá, Cá nhân, Tổng quan của quán và đổi vai trò hiển thị đúng. Trong lúc thử, app bị crash native (SIGSEGV trong `MountingCoordinator::pullTransaction`) vài lần ở lần mở đầu tiên rồi không lặp lại được (10/10 lần mở sau đều ổn); chưa rõ nguyên nhân. Chưa chạy trên Android 13 (API 33).

## Lưu trữ backend và đối chiếu API (#16)

- Người phụ trách: Nguyễn Thành Nam.
- Công cụ: OpenAI Codex trong ChatGPT.
- Mức sử dụng AI: L3 — phần lớn mã nguồn ban đầu do AI tạo.

### Phạm vi hỗ trợ của AI

- Thiết kế Prisma Schema, migration và dữ liệu seed.
- Chuyển cơ chế lưu trữ dữ liệu từ RAM sang PostgreSQL.
- Hỗ trợ xây dựng Store, DTO, Controller và Swagger.
- Xây dựng kiểm thử đơn vị và kiểm thử tích hợp.
- Soạn tài liệu README và đối chiếu API với OpenAPI Contract.

### Phần công việc của thành viên

- Phân tích yêu cầu và tiêu chí nghiệm thu của Issue #16.
- Áp dụng và kiểm tra bản vá trên branch feat/16-postgres.
- Thiết lập môi trường phát triển trên Windows và Docker Desktop.
- Thực hiện migration, seed và kiểm tra dữ liệu PostgreSQL.
- Kiểm thử API thông qua Swagger và PowerShell.
- Kiểm tra kết quả tính tiền, trạng thái đơn hàng và khả năng
  lưu trữ dữ liệu sau khi khởi động lại backend.
- Xử lý cấu hình định dạng mã nguồn và thực hiện kiểm thử local.
- Quản lý commit, push branch và chuẩn bị Pull Request.

### Kiểm chứng

- Môi trường thành viên: Windows, Docker Desktop, PostgreSQL 16.
- pnpm check: thành công.
- pnpm --dir backend build: thành công.
- pnpm test:integration: thành công.
- Kiểm tra seed chạy lại không nhân bản dữ liệu.
- Kiểm tra dữ liệu đơn hàng và trạng thái món sau khi restart API.
- Kiểm tra các trường hợp sai tổng tiền, món hết hàng và
  chuyển trạng thái không hợp lệ.

Kết quả CI và review của thành viên khác được theo dõi tại
Pull Request liên kết với Issue #16.

## #22 — Đơn hàng và biên lai sinh viên

- Người phụ trách theo phân công là Minh (`hminh1805`). Công cụ OpenAI Codex, mức L3 (phần lớn bản nháp do AI tạo). Minh chọn issue và yêu cầu giải thích cách sửa. Chưa ghi nhận code, review hoặc kiểm thử độc lập của Minh.
- AI tích hợp schema #43, nối JWT với tạo, đọc và hủy đơn ở `backend/src/modules/orders/` và `backend/src/store.ts`, nối `mobile/app/student/orders.tsx` với danh sách, bảo vệ `mobile/app/orders/[id].tsx` và dùng giao diện chung trong `mobile/src/features/orders/`, cập nhật README và test ở hai workspace.
- Kiểm chứng bằng `pnpm check`, build backend, test tích hợp PostgreSQL riêng và [kịch bản hai sinh viên](backend/README.md#xem-thử-hai-sinh-viên-trên-máy-cá-nhân). Test HTTP kiểm tra hai người dùng, hủy và nhận đơn đồng thời, 409 INVALID_TRANSITION và lịch sử. Cần ghép guard #18 và đăng nhập #23. Chưa thử trên APK Android có NetInfo.

## #30 — Thông báo đơn hàng

- Minh (`hminh1805`) phụ trách. Công cụ OpenAI Codex, mức L3. Minh chọn phạm vi backend và yêu cầu ghi rõ ca thiếu thiết bị. Chưa ghi nhận Minh tự viết code, review hoặc kiểm thử độc lập.
- AI viết schema trong `backend/prisma/`, xác thực và phân trang dùng chung trong `backend/src/common/`, cập nhật `modules/orders/`, thêm API, worker và kết nối Expo trong `modules/notifications/`, nối vào Nest, cập nhật cấu hình mẫu, README và bài kiểm thử trong `backend/test/`.
- Kiểm chứng bằng `pnpm check`, build backend, `pnpm test:integration` với PostgreSQL riêng, migration thông báo sau #43, POST/PATCH qua HTTP và Expo giả lập. Cần ghép #18, #24, #25, #35 và lưu bằng chứng đã che dữ liệu khi nhận push thật trên điện thoại.

## #35 — Thông báo Android cho sinh viên và quán

- Người phụ trách Minh (hminh1805). OpenAI Codex, mức L3. Minh chọn task và yêu cầu tài liệu giải thích. Chưa ghi nhận kiểm thử độc lập của Minh.
- Codex viết luồng nhận, đăng ký, kiểm tra phiên và mở đơn trong mobile/src/features/notifications, nối route và màn vào app, bổ sung GET chi tiết đơn theo quán trong backend/src/modules/orders, phiên xem thử cục bộ và kiểm thử.
- Kiểm chứng bằng pnpm check, build backend, kiểm thử client với PostgreSQL, Chrome và xuất gói JavaScript Android. [Kịch bản và giới hạn](docs/testing/35/README.md). Chưa chạy trên Android 13 hoặc nhận push thật. Cần ghép #23, #27 và #28.
