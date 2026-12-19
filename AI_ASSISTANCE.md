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

## #22 — Đơn hàng và biên lai sinh viên

- Người phụ trách theo phân công là Minh (`hminh1805`). Công cụ OpenAI Codex, mức L3 (phần lớn bản nháp do AI tạo). Minh chọn issue và yêu cầu giải thích cách sửa. Chưa ghi nhận code, review hoặc kiểm thử độc lập của Minh.
- AI triển khai phần đọc đơn trong `backend/prisma/schema.prisma`, `backend/src/modules/orders/`, đăng ký route, tách GET demo, nối `mobile/app/student/orders.tsx` với danh sách, bảo vệ `mobile/app/orders/[id].tsx` và dùng giao diện chung trong `mobile/src/features/orders/`, cập nhật README và test ở hai workspace.
- Kiểm chứng bằng `pnpm check`, build backend, test tích hợp PostgreSQL riêng và [kịch bản hai sinh viên](backend/README.md#xem-thử-hai-sinh-viên-trên-máy-cá-nhân). Cần đối chiếu lại với schema #16, guard #18 và đăng nhập #23 khi tích hợp. Chưa thử trên APK Android có NetInfo.

## #30 — Thông báo đơn hàng

- Minh (`hminh1805`) phụ trách. Công cụ OpenAI Codex, mức L3. Minh chọn phạm vi backend và yêu cầu ghi rõ ca thiếu thiết bị. Chưa ghi nhận Minh tự viết code, review hoặc kiểm thử độc lập.
- AI viết schema trong `backend/prisma/`, xác thực và phân trang dùng chung trong `backend/src/common/`, cập nhật `modules/orders/`, thêm API, worker và kết nối Expo trong `modules/notifications/`, nối vào Nest, cập nhật cấu hình mẫu, README và bài kiểm thử trong `backend/test/`.
- Kiểm chứng bằng `pnpm check`, build backend, `pnpm test:integration` với PostgreSQL riêng và Expo giả lập. Cần ghép #18, #24, #25, #35 và lưu bằng chứng đã che dữ liệu khi nhận push thật trên điện thoại.
