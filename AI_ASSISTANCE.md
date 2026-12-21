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

- Người phụ trách theo phân công: Nguyễn Thành Nam. Công cụ: OpenAI Codex trong ChatGPT. Mức **L3** cho bản vá này.
- Nam cung cấp nhiệm vụ, tiêu chí nghiệm thu và chọn tự quản lý việc push. Chưa ghi nhận bước tự sửa mã, review hay chạy thử độc lập của Nam.
- AI soạn schema, migration và seed trong `backend/prisma`, Store, DTO, controller, Swagger trong `backend/src`, kiểm thử `backend/test`, scripts, CI, README và đối chiếu `docs/api/issue-16.md`.
- Kiểm chứng tự động trên Linux, PostgreSQL 16.16 và Node 24.24.0. Format, lint, typecheck, contract, build và test tích hợp hai tiến trình đạt. Lệnh tổng hợp pnpm check gặp EPERM khi tsx mở socket IPC. Đã chạy trực tiếp `node --import tsx --test test/*.test.ts` trong backend và mobile. Cần cập nhật kết quả kiểm chứng của thành viên và CI khi có PR.
