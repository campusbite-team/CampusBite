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

## Khám phá quán, thực đơn và chọn món (#19)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo** theo issue, API contract và Figma của nhóm.
- Thành viên quyết định: bám contract thay vì backend demo, giao diện theo Figma khoảng 90%. AI đề xuất để phần sửa giỏ và thanh toán cho #20; màn giỏ hiện tại chỉ để xem.
- Phạm vi: danh sách quán tải thêm trang theo `nextCursor`, chi tiết quán và thực đơn, chi tiết món (số lượng, ghi chú), giỏ trong `mobile/src/stores/cart.ts`, màn xem nhanh giỏ `mobile/src/features/cart/`, component `RemoteImage`, `QuantityStepper`, hộp xác nhận `dialog.ts`, test `mobile/test/cart.test.ts`. Bỏ ảnh dự phòng `shop-fallback.jpg`; ảnh lỗi giờ hiện ô nền kem kèm icon.
- Kiểm chứng: `pnpm check` (17 test mobile). Chạy trên máy ảo Android 15 với mock theo contract: tải trang 2 danh sách quán; quán đóng không thêm được món; món hết có nhãn "Hết món" và không chọn được; món ẩn không hiện; ảnh lỗi hiện ô thay thế; thực đơn rỗng; số lượng, ghi chú chuyển đúng sang giỏ; thêm món quán khác hỏi trước khi xoá giỏ; món vừa hết được cập nhật khi quay lại màn và khi mở lại app từ nền; mất mạng hiện "Chưa có kết nối mạng" và tự tải lại khi có mạng; lỗi 500 hiện thông báo và Thử lại tải được. Điều hướng: chi tiết quán và món nằm trong stack của tab Khám phá nên thanh tab luôn hiện; đổi tab rồi quay lại giữ đúng màn; bấm lại tab về đầu stack; từ giỏ quay về quán hoặc món thì giỏ đóng lại, nút Back lùi đúng thứ tự. Chưa thử với API thật vì cần đăng nhập (#23).
