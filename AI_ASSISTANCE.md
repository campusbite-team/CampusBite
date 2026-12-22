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

### Sửa theo review PR #43 (L3)

- Nguyễn Thành Nam cung cấp phản hồi review. OpenAI Codex soạn bản sửa trong `backend/src`, migration Payment, ánh xạ Prisma, seed, test và tài liệu. Chưa ghi nhận kiểm thử độc lập của Nam cho riêng phần sửa này.
- Codex đã kiểm tra trên Linux với PostgreSQL 16.16. Test HTTP bao gồm báo chuyển, xác nhận đồng thời, kiểm tra quán, hoàn tất QR, lỗi INVALID_TRANSITION và đọc lại sau restart. Đã thử riêng list/detail của OrdersService #39 (2312943) với seed QR. Đây chưa phải kiểm thử toàn bộ nhánh #39 sau rebase. Token demo cần thay bằng phiên #18 trước khi tích hợp thật.
- Sau khi Minh cập nhật #39, Nam yêu cầu đồng bộ mã, nâng cấp môi trường local và cập nhật PR. Codex giữ `OrderLine` và `pickupName`, đồng bộ `Store` và các controller với #39 ở `2bf0df8`, bổ sung test quyền sở hữu giữa hai sinh viên trong `backend/test/integration.mjs` và sửa hướng dẫn trong hai README cùng `docs/api/issue-16.md`.
- Codex đã sao lưu, nâng cấp và seed DB local trên Windows với PostgreSQL 16.16. `pnpm check`, build backend và `pnpm test:integration` đều đạt. Kiểm tra riêng TypeScript và chạy `OrdersService.list/detail` của Minh với Prisma và Store của #43 cho kết quả khớp biên lai qua HTTP, truy cập đơn của sinh viên khác trả 404. Cần chạy lại toàn bộ #39 sau rebase. Đây là kết quả tự động, chưa ghi nhận Nam tự kiểm thử phần đồng bộ.

## Đăng nhập, phiên và phân quyền API (#18)

- Nguyễn Thành Nam phụ trách. Công cụ OpenAI Codex, mức **L3** vì phần lớn mã và kiểm thử của thay đổi này do AI soạn.
- Nam yêu cầu bắt đầu #18 riêng, giữ phần còn lại của #16 để tự xử lý và giới hạn công việc ở phần mình phụ trách. Chưa ghi nhận Nam tự kiểm thử hoặc review độc lập bản #18.
- Codex thực hiện `backend/src/modules/auth`, `backend/src/common`, cấu hình NestJS, kiểm tra quyền trong các controller và Store, migration `AuthSession`, cấp tài khoản dev trong `backend/prisma`, cấu hình phụ thuộc, `backend/test`, README và [ghi chú tích hợp #23](docs/api/issue-18.md).
- Kiểm chứng tự động trên Windows bằng Prisma validate, `pnpm check`, build backend và `pnpm test:integration` trên schema PostgreSQL riêng. Các ca gồm cấp tài khoản hai lần, đăng nhập sai, thiếu và hết hạn phiên, refresh đồng thời, đăng xuất, đổi ID, sai vai trò, dữ liệu sau khi từ chối, log và khởi động lại API. Chưa thử trên app của #23.

## Báo giá và tạo đơn một lần (#24)

- Nguyễn Thành Nam phụ trách. Công cụ OpenAI Codex, mức **L3** vì AI soạn phần lớn mã và kiểm thử trong thay đổi này.
- Nam yêu cầu triển khai #24 sau #18. Chưa ghi nhận phần mã do Nam tự viết hay kiểm thử độc lập của Nam cho #24.
- Codex bổ sung khóa chống trùng theo sinh viên trong `backend/prisma`, logic tính tiền trong `backend/src/modules/orders/checkout.ts`, giao dịch trong Store, DTO, controller, Swagger và đường dẫn lỗi nhập liệu. Codex viết kiểm thử trong `backend/test`, cập nhật `backend/README.md` và [mẫu gửi đơn cho #26](docs/api/issue-24.md).
- Kiểm chứng tự động trên Windows với PostgreSQL trong schema thử riêng. Đã kiểm tra Prisma, build và `pnpm test:integration` với ví dụ OpenAPI 109.000đ, phí tắt, món hết và ẩn, liên hệ sai, quyền sở hữu, hai yêu cầu đồng thời, mất phản hồi, gửi lại sau restart và chặn QR khi còn chờ. Chưa thử trên ứng dụng mobile #26.

## Trạng thái, ETA và bộ đếm hoàn tất đơn (#25)

- Nguyễn Thành Nam phụ trách. Công cụ OpenAI Codex, mức **L3** vì phần lớn thay đổi của #25 và kiểm thử do AI soạn.
- Nam yêu cầu tiếp tục #25 sau #24. Chưa ghi nhận mã tự viết hay kiểm thử độc lập của Nam cho #25.
- Codex cập nhật Store, DTO, controller, Swagger, `backend/src/modules/orders`, migration `OrderEvent`, kiểm thử trong `backend/test`, README và [hướng dẫn #27, #28](docs/api/issue-25.md). Đã đối chiếu cách worker của #41 đọc sự kiện đã commit.
- Kiểm chứng tự động trên Windows với Prisma, build, unit test và `pnpm test:integration` trên PostgreSQL riêng. Đã kiểm tra 98 tổ hợp vai trò và trạng thái, ETA 15/20/30, tranh chấp nhận và hủy, hoàn tất đồng thời, ngày hoàn tất, đọc sau restart và cô lập sự kiện khi rollback. Chưa chạy thử hai điện thoại hoặc gửi push thực.

## CI và triển khai backend (#31)

- Nguyễn Thành Nam phụ trách. OpenAI Codex mức **L3**. Nam yêu cầu triển khai #31. Chưa ghi nhận mã tự viết hoặc kiểm thử độc lập của Nam trong phần này.
- Codex bổ sung kiểm tra Docker trong `.github/workflows/ci.yml`, đóng gói Prisma, cấu hình Render, health controller, khởi động API, cấp tài khoản thử, kiểm thử trong `backend/test` và [hướng dẫn triển khai](backend/deploy/README.md).
- Đã chạy `pnpm check`, build, integration và `pnpm --dir backend test:container` trên Windows. Docker thử hai vai xử lý đơn COD đủ năm mốc, nhận 503 khi ngắt PostgreSQL và 200 sau khi DB phục hồi. Sau khi restart, hai phía đọc đúng biên lai, lịch sử và thực đơn. Kiểm tra log không thấy mật khẩu thử hoặc JWT. Chưa triển khai và kiểm tra URL HTTPS công khai.
