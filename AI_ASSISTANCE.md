# Sử dụng AI trong CampusBite

Tài liệu này tổng hợp mức độ sử dụng AI trong dự án CampusBite (mức L0--L3 theo quy định môn học), đồng bộ với Chương 7 của báo cáo cuối kỳ.

## Bảng tổng hợp theo hạng mục

| Hạng mục (người phụ trách) | Công cụ, mức | Phần AI làm | Phần sinh viên làm và cách kiểm chứng |
|---|---|---|---|
| Ý tưởng, khảo sát, phạm vi MVP (cả nhóm) | Không dùng AI, **L0** | Không | Nhóm tự thiết kế và chạy khảo sát (14 phản hồi, 12 hợp lệ), phân tích nhu cầu, chọn năm mốc trạng thái, quyết định loại GPS và đánh giá. |
| Thiết kế Figma và bộ nhận diện (cả nhóm) | AI hỗ trợ rà soát, **L1** | Gợi ý rà soát tính nhất quán màu sắc, khoảng cách và kích thước vùng chạm | Cả nhóm tự xây dựng wireframe, design system, prototype Figma từ Assignment 2 và cung cấp bộ nhận diện thương hiệu; tự đối chiếu giữa bản thiết kế và ứng dụng. |
| Đặc tả OpenAPI, khung dự án, CI (Thời) | Codex, **L3** | Soạn đặc tả, cấu hình, kiểm thử đầu tiên | Chọn công nghệ, cách cấp tài khoản, quy trình thử QR, phí giao theo quán; kiểm tra qua CI. |
| Ứng dụng: đăng nhập, khám phá, giỏ, đặt đơn, tìm quán, đăng ký, thực đơn (Thời) | Claude Code, **L3** | Viết phần lớn mã nguồn, kiểm thử đơn vị và kịch bản chạy trên máy ảo | Đặt yêu cầu bám Figma, chọn hướng xử lý, duyệt PR và kiểm tra luồng trên Android. |
| Cơ sở dữ liệu (Nam) | Codex, **L3** | Lược đồ, dữ liệu mẫu, API ban đầu | Tự dựng môi trường, chạy migration, kiểm thử API bằng Swagger và PowerShell, xác minh dữ liệu sau khi khởi động lại. |
| Phân quyền, đặt đơn, vòng đời đơn (Nam) | Codex, **L3** | Phần lớn mã nguồn và kiểm thử tích hợp | Quyết định thứ tự làm và phạm vi, chỉnh sửa theo góp ý PR, kiểm thử tích hợp cùng ứng dụng. |
| Lịch sử, theo dõi, thông báo, đo lường (Minh) | Codex, **L3** | Phần lớn mã nguồn, kiểm thử, hướng dẫn cấu hình đo | Chọn issue, bổ sung ca thử còn thiếu, rà soát cùng nhóm trên Android. |
| Màu trạng thái và số đơn chờ của quán (Minh) | Codex, **L1** | Chỉ vị trí tệp/API, góp ý khi đọc mã và chẩn đoán lỗi hiển thị | Trực tiếp thử vai quán với người dùng, thiết kế và tự viết mã phân nhóm màu, badge số chờ và sửa lỗi giữ tab khi tải tài khoản thất bại. |
| Trang giới thiệu sản phẩm và Poster A0 (Minh) | Codex, **L1** | Gợi ý rà soát bố cục, câu chữ và kiểm tra hiển thị HTML/PDF | Thiết kế và cập nhật trang giới thiệu cùng tệp PDF Poster A0 từ ảnh chụp thật và bộ nhận diện của nhóm; tự kiểm tra trên trình duyệt và tệp xuất PDF. |
| Thực đơn, tiếp nhận đơn, QR, giao đơn (Tính) | Codex, Antigravity, **L3** | Phần lớn mã nguồn ban đầu | Tự kiểm thử màn bật/tắt món, sửa theo góp ý ở các PR, kiểm thử luồng trên Android. |
| Máy chủ, triển khai, phát hành, đăng ký quán (Thời) | Claude Code, **L3** | Kịch bản triển khai, quy trình phát hành APK và luồng đăng ký quán | Chọn VPS và CI trên GitHub, cấp máy chủ, tên miền, khóa ký, cấu hình Firebase và Expo; xác minh bản chạy thực tế. |
| Cải tiến giao diện chuẩn di động và bộ nhận diện thương hiệu (Thời) | Antigravity (Gemini), **L2** | Rà soát anti-pattern giao diện, tái cấu trúc điều hướng, gộp màn Xác nhận đơn và cấu hình prebuild icon/splash | Trực tiếp kiểm tra từng màn hình trên Android, chỉ ra lỗi hiển thị thực tế (tab bar, câu chữ QR, 5 màn còn tồn đọng), cung cấp bộ brand assets và duyệt hợp nhất. |
| Kiểm thử trên điện thoại thật (Thời, cả nhóm) | Claude Code, Antigravity, **L1** | Gợi ý danh sách kịch bản kiểm thử biên và hỗ trợ tổng hợp bảng kết quả | Nhóm cài APK trực tiếp lên Samsung Galaxy S24+, thực hiện 12 kịch bản R1--R12 trên máy chủ thật, ghi nhận lỗi R11--R12 và xác minh lại sau khi sửa. |
| Thử nghiệm với người dùng ngoài nhóm (cả nhóm) | Không dùng AI, **L0** | Không | Nhóm mời 5 sinh viên ngoài nhóm tự cài ứng dụng, thực hiện độc lập các nhiệm vụ T1--T5 (không đo thời gian thao tác) và thu thập phiếu phản hồi đã ẩn danh. |
| Đánh giá sản phẩm, kết luận và hướng phát triển (cả nhóm) | Claude Code, Antigravity, **L1** | Hỗ trợ soát lỗi diễn đạt và bố cục trình bày | Nhóm tự tổng hợp nhận định, đối chiếu tiêu chí thành công và viết lại kết luận, hạn chế theo kết quả thực tế. |
| Soạn thảo các chương báo cáo còn lại (cả nhóm) | Claude Code, Antigravity, **L2** | Hỗ trợ dựng khung nháp, vẽ sơ đồ minh họa và rà soát tính nhất quán | Mỗi thành viên rà soát, chỉnh sửa đáng kể phần nội dung kỹ thuật mình phụ trách và đối chiếu với mã nguồn, số liệu thực tế. |

---

## Nhật ký chi tiết theo từng đợt phát triển

## Nền tảng phát triển, hợp đồng API và kiểm tra tự động

- Người phụ trách theo phân công: Nguyễn Hữu Thời. Công cụ: OpenAI Codex qua omp. Mức hiện tại của bản nháp: **L3 — phần lớn do AI tạo**. Đây không phải đánh giá toàn bộ dự án.
- Thành viên đã chọn công nghệ mobile/backend, pnpm, cách cấp tài khoản, hình thức thử QR, phí giao riêng từng quán và yêu cầu chỉ chạy CI. AI soạn đặc tả, quy ước, cấu hình workspace, mã kết nối và kiểm thử ban đầu.
- Phạm vi: `docs/api/`, `CONTRIBUTING.md`, README, cấu hình pnpm, Git hooks, `.github/workflows/ci.yml`, `mobile/`, cấu hình Docker, Prisma, điểm nhận và kiểm thử mới trong `backend/`. Bản demo API cũ không nằm trong đánh giá này.
- Kiểm chứng tự động: xem lệnh trong [quy ước phát triển](CONTRIBUTING.md) và log CI của PR. Tự động hóa không thay thế xác minh của sinh viên.

## Khung ứng dụng mobile (#17)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo** theo yêu cầu và thiết kế Figma của nhóm.
- Thành viên quyết định: lấy Figma làm chuẩn khoảng 90%, bám API contract thay vì backend demo, cho phép tạo thêm asset.
- Phạm vi: `mobile/app/`, `mobile/src/shared/` (theme, UI dùng chung, phân loại lỗi API, theo dõi mạng), `mobile/src/features/restaurants`, `profile`, `shop-home`, `pickup`, `mobile/test/`, ảnh trong `mobile/assets/images/` tải từ Figma của nhóm.
- Kiểm chứng: `pnpm check` (9 test mobile), xuất bundle Android bằng Expo, chạy bản web với mock theo contract và so ảnh chụp với Figma; build APK dev mới (có NetInfo native) và chạy trên máy ảo Android 15 với mock theo contract: màn Khám phá, Cá nhân, Tổng quan của quán và đổi vai trò hiển thị đúng. Trong lúc thử, app bị crash native (SIGSEGV trong `MountingCoordinator::pullTransaction`) vài lần ở lần mở đầu tiên rồi không lặp lại được (10/10 lần mở sau đều ổn); chưa rõ nguyên nhân. Chưa chạy trên Android 13 (API 33).

## Đăng nhập, phiên và phân quyền API (#18)

- Nguyễn Thành Nam phụ trách. Công cụ OpenAI Codex, mức **L3** vì phần lớn mã và kiểm thử của thay đổi này do AI soạn.
- Nam yêu cầu bắt đầu #18 riêng, giữ phần còn lại của #16 để tự xử lý và giới hạn công việc ở phần mình phụ trách.
- Codex thực hiện `backend/src/modules/auth`, `backend/src/common`, cấu hình NestJS, kiểm tra quyền trong các controller và Store, migration `AuthSession`, cấp tài khoản dev trong `backend/prisma`, cấu hình phụ thuộc, `backend/test`, README và [ghi chú tích hợp #23](docs/api/issue-18.md).
- Kiểm chứng tự động trên Windows bằng Prisma validate, `pnpm check`, build backend và `pnpm test:integration` trên schema PostgreSQL riêng. Các ca gồm cấp tài khoản hai lần, đăng nhập sai, thiếu và hết hạn phiên, refresh đồng thời, đăng xuất, đổi ID, sai vai trò, dữ liệu sau khi từ chối, log và khởi động lại API. Chưa thử trên app của #23.
- Sau [review của Thời trên PR #49](https://github.com/campusbite-team/CampusBite/pull/49#issuecomment-7921697577), Nam yêu cầu sửa giới hạn đăng nhập sau proxy. OpenAI Codex (L3) cập nhật `backend/src/main.ts`, `backend/.env.example`, README và kiểm thử tích hợp. Thời đã kiểm tra luồng phiên với #23 trên Android và web.
- Đã chạy `pnpm check`, build API và integration test PostgreSQL. Khi truy cập trực tiếp, đổi header IP không mở lại hạn mức. Với proxy tin cậy theo CIDR và cấu hình một proxy bắt buộc, IP thứ nhất bị 429 ở lần 11 còn IP thứ hai đăng nhập thành công. Cần đặt `TRUST_PROXY` theo hạ tầng thực tế trước buổi demo #36.

## Khám phá quán, thực đơn và chọn món (#19)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo** theo issue, API contract và Figma của nhóm.
- Thành viên quyết định: bám contract thay vì backend demo, giao diện theo Figma khoảng 90%. AI đề xuất để phần sửa giỏ và thanh toán cho #20; màn giỏ hiện tại chỉ để xem.
- Phạm vi: danh sách quán tải thêm trang theo `nextCursor`, chi tiết quán và thực đơn, chi tiết món (số lượng, ghi chú), giỏ trong `mobile/src/stores/cart.ts`, màn xem nhanh giỏ `mobile/src/features/cart/`, component `RemoteImage`, `QuantityStepper`, hộp xác nhận `dialog.ts`, test `mobile/test/cart.test.ts`. Bỏ ảnh dự phòng `shop-fallback.jpg`; ảnh lỗi giờ hiện ô nền kem kèm icon.
- Kiểm chứng: `pnpm check` (17 test mobile). Chạy trên máy ảo Android 15 với mock theo contract: tải trang 2 danh sách quán; quán đóng không thêm được món; món hết có nhãn "Hết món" và không chọn được; món ẩn không hiện; ảnh lỗi hiện ô thay thế; thực đơn rỗng; số lượng, ghi chú chuyển đúng sang giỏ; thêm món quán khác hỏi trước khi xoá giỏ; món vừa hết được cập nhật khi quay lại màn và khi mở lại app từ nền; mất mạng hiện "Chưa có kết nối mạng" và tự tải lại khi có mạng; lỗi 500 hiện thông báo và Thử lại tải được. Điều hướng: chi tiết quán và món nằm trong stack của tab Khám phá nên thanh tab luôn hiện; đổi tab rồi quay lại giữ đúng màn; bấm lại tab về đầu stack; từ giỏ quay về quán hoặc món thì giỏ đóng lại, nút Back lùi đúng thứ tự. Chưa thử với API thật vì cần đăng nhập (#23).

## Tìm quán qua API (#45)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức **L3**: phần lớn mã, kiểm thử và tài liệu do AI viết theo issue.
- Phạm vi: tham số `q`, `area`, `openOnly` trong `docs/api/openapi.yaml`; migration `202612220004_restaurant_search`, `backend/src/common/search.ts`, `backend/src/store.ts`; ô tìm trong `DiscoverScreen.tsx` và `useRestaurants.ts`.
- Kiểm chứng do Claude Code chạy: `pnpm check`, `pnpm test:integration` (thêm `backend/test/search.integration.mjs`) và thao tác bằng script trên máy ảo Android 15 với NestJS, PostgreSQL thử riêng có 33 quán. [Ảnh](docs/testing/45/).

## Đăng nhập, khôi phục phiên và điều hướng theo vai trò (#23)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo** theo issue #23, API contract và [hướng dẫn tích hợp phiên của #18](docs/api/issue-18.md) (PR #49).
- Thành viên quyết định: chỉ làm phạm vi #23 (không làm đăng ký, quên mật khẩu); giao diện theo Figma. Figma không có màn đăng nhập nên màn này dựng từ component Input/Field, Button, Card/Notice; nút đổi vai ở S15 giữ vị trí nhưng đổi thành "Đổi tài khoản" vì mỗi tài khoản chỉ có một vai.
- Phạm vi: `mobile/src/features/auth/` (phiên, kho bảo mật, màn đăng nhập), `mobile/src/shared/api/auth.ts` (gắn token, làm mới phiên khi 401), `mobile/src/shared/ui/TextField.tsx`, chặn khu vực theo vai trong `mobile/app/_layout.tsx`, `mobile/app/index.tsx`, `app/login.tsx`, S15 và H01; bỏ `mobile/src/stores/role.ts`; test `mobile/test/auth.test.ts`.
- Kiểm chứng: `pnpm check` (37 test mobile, trong đó 20 test phiên dùng axios giả). `/code-review` tìm 3 lỗi (request của tài khoản cũ bị gửi lại bằng token tài khoản mới, dùng chung lần làm mới của phiên trước, đăng xuất không thu hồi phiên khi thiếu hoặc hết hạn access token); đã sửa và thêm test. Cố ý phá từng chỗ sửa để chắc test bắt được. Chạy bản web với backend của PR #49 và PostgreSQL local: đăng nhập sai, mất mạng, sinh viên và quán vào đúng khu vực, mở đường dẫn khu vực khác vai bị đưa về khu của mình, đổi tài khoản rồi bấm Back không quay lại, phiên bị thu hồi trên server thì về màn đăng nhập với thông báo hết hạn. Chạy trên máy ảo Android 15 với bản dev: sinh viên và quán đăng nhập vào đúng khu vực, tắt hẳn app rồi mở lại vẫn vào thẳng (phiên khôi phục từ expo-secure-store), đổi tài khoản rồi bấm Back thì thoát app. Bản web giữ phiên trong bộ nhớ nên tải lại trang phải đăng nhập lại.
- Khi ghép với đo lường #32 (PR #47): Claude Code đăng ký interceptor đo lường sau `installAuth` và sửa `observe` trong `mobile/src/shared/analytics/metrics.ts` để request được làm mới token rồi gửi lại chỉ đếm một lần theo kết quả cuối. Test mới trong `mobile/test/analytics.test.ts` đỏ trước khi sửa (đếm hai lần `ok`), xanh sau khi sửa; `pnpm check` 46 test mobile.

## Giỏ hàng và điểm nhận mặc định (#20)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức **L3**: phần lớn mã, kiểm thử và tài liệu do AI viết theo issue và Figma S05, S16, S17.
- Phạm vi: `mobile/src/features/cart/CartScreen.tsx`, `mobile/src/stores/cart.ts`, `draft.ts`, `draftFiles*.ts`, phần đối chiếu điểm nhận trong `mobile/src/features/pickup/`, nối lưu giỏ với phiên trong `mobile/src/features/auth/session.ts` và màn giữ chỗ `CheckoutScreen.tsx` cho #26.
- Kiểm chứng do Claude Code chạy: `pnpm check`, `pnpm test:integration` và thao tác bằng script trên máy ảo Android 15 với NestJS, PostgreSQL thử riêng. Dev build cũ cần thay tạm `expo-crypto` lúc chạy, thay đổi đó không commit. [Ảnh](docs/testing/20/).

## Thanh toán và gửi đơn (#26)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức **L3**: phần lớn mã, kiểm thử và tài liệu do AI viết theo issue, `docs/api/issue-24.md` và Figma S06. S06Q, S21, S22 dựng theo danh sách thành phần của Figma, chưa đối chiếu với ảnh.
- Phạm vi: `mobile/src/features/checkout/`, `mobile/src/stores/attempt.ts`, phần lưu yêu cầu dở trong `mobile/src/stores/draft.ts`, `mobile/src/shared/uuid*.ts`, cảnh báo và tải lại khi quay về trong `CartScreen.tsx`, `mobile/test/checkout.test.ts`.
- Kiểm chứng do Claude Code chạy: `pnpm check`, `pnpm test:integration` và thao tác bằng script trên máy ảo Android 15 với NestJS, PostgreSQL thử riêng. Mất phản hồi được giả lập bằng proxy cắt kết nối sau khi server xử lý xong. Dev build cũ cần thay tạm `expo-crypto` lúc chạy, thay đổi đó không commit. [Ảnh](docs/testing/26/).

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

- Nguyễn Thành Nam cung cấp phản hồi review. OpenAI Codex soạn bản sửa trong `backend/src`, migration Payment, ánh xạ Prisma, seed, test và tài liệu.
- Codex đã kiểm tra trên Linux với PostgreSQL 16.16. Test HTTP bao gồm báo chuyển, xác nhận đồng thời, kiểm tra quán, hoàn tất QR, lỗi INVALID_TRANSITION và đọc lại sau restart. Đã thử riêng list/detail của OrdersService #39 (2312943) với seed QR. Đây chưa phải kiểm thử toàn bộ nhánh #39 sau rebase. Token demo cần thay bằng phiên #18 trước khi tích hợp thật.
- Sau khi Minh cập nhật #39, Nam yêu cầu đồng bộ mã, nâng cấp môi trường local và cập nhật PR. Codex giữ `OrderLine` và `pickupName`, đồng bộ `Store` và các controller với #39 ở `2bf0df8`, bổ sung test quyền sở hữu giữa hai sinh viên trong `backend/test/integration.mjs` và sửa hướng dẫn trong hai README cùng `docs/api/issue-16.md`.
- Codex đã sao lưu, nâng cấp và seed DB local trên Windows với PostgreSQL 16.16. `pnpm check`, build backend và `pnpm test:integration` đều đạt. Kiểm tra riêng TypeScript và chạy `OrdersService.list/detail` của Minh với Prisma và Store của #43 cho kết quả khớp biên lai qua HTTP, truy cập đơn của sinh viên khác trả 404. Cần chạy lại toàn bộ #39 sau rebase.

## #22 — Đơn hàng và biên lai sinh viên

- Người phụ trách theo phân công là Minh (`hminh1805`). Công cụ OpenAI Codex, mức L3 (phần lớn bản nháp do AI tạo). Minh chọn issue và yêu cầu giải thích cách sửa.
- AI tích hợp schema #43, nối JWT với tạo, đọc và hủy đơn ở `backend/src/modules/orders/` và `backend/src/store.ts`, nối `mobile/app/student/orders.tsx` với danh sách, bảo vệ `mobile/app/orders/[id].tsx` và dùng giao diện chung trong `mobile/src/features/orders/`, cập nhật README và test ở hai workspace.
- Kiểm chứng bằng `pnpm check`, build backend, test tích hợp PostgreSQL riêng và [kịch bản hai sinh viên](backend/README.md#xem-thử-hai-sinh-viên-trên-máy-cá-nhân). Test HTTP kiểm tra hai người dùng, hủy và nhận đơn đồng thời, 409 INVALID_TRANSITION và lịch sử. Chưa thử trên APK Android có NetInfo.
- Ngày 2026-12-22, Claude Code (theo yêu cầu của Thời, `thoinguyenhuu`) gộp `main` vào nhánh: dùng guard #18, giữ route tạo, xem và hủy đơn của #24 và #25, chuyển app sang phiên #23, bỏ guard, máy chủ và đăng nhập xem thử, viết lại test phiên ở hai workspace.

## #28 — Theo dõi đơn của sinh viên

- Minh (`hminh1805`) chọn làm tiếp #28 trên nhánh riêng. OpenAI Codex tạo bản nháp mức L3.
- Trong `mobile/src/features/orders/`, AI viết timeline, mở trình quay số, xác nhận hủy, đồng bộ theo phiên và xử lý xung đột. AI thêm `mobile/test/tracking.test.ts` và `mobile/test/tracking.integration.ts` để gọi API thật trên localhost.
- Kiểm tra bằng `pnpm check`, test tích hợp PostgreSQL và [kịch bản theo dõi đơn](docs/testing/28/README.md). Hai phiên Expo web đọc qua NestJS. Thay đổi từ quán được mô phỏng trong DB thử, còn phản hồi hủy trên web dùng mẫu OpenAPI. Bài tích hợp riêng dùng client mobile, Nest và PostgreSQL của #43 để kiểm tra hủy, vào lịch sử và tải lại khi nhận 409. Cần thử trên hai thiết bị với API #25, bao gồm lúc quán nhận đơn đồng thời với sinh viên hủy.
- Ngày 2026-12-22, Claude Code (theo yêu cầu của Thời, `thoinguyenhuu`) gộp `main` vào nhánh: chuyển sang phiên #23, đổi test tích hợp sang API quán #25, vòng xoay làm mới chỉ hiện khi người dùng tự kéo.

## #28 và #32 — Kiểm thử chung trên API đặt đơn

- Minh (`hminh1805`) dùng OpenAI Codex mức L3 để mở rộng `mobile/test/tracking.integration.ts` và cập nhật `docs/testing/28`, `docs/testing/32`. Minh yêu cầu làm trước các ca còn thiếu. Codex đối chiếu dữ liệu quán và sinh viên trên NestJS và PostgreSQL, mô phỏng lỗi mạng và kiểm tra gửi lại cùng lượt với bộ thu trong bộ nhớ. Chưa kiểm thử độc lập trên hai điện thoại hoặc dashboard Firebase.

## Báo giá và tạo đơn một lần (#24)

- Nguyễn Thành Nam phụ trách. Công cụ OpenAI Codex, mức **L3** vì AI soạn phần lớn mã và kiểm thử trong thay đổi này.
- Nam yêu cầu triển khai #24 sau #18.
- Khi Nam yêu cầu sửa PR #50, Codex đồng bộ với #49 và tách ca kiểm tra proxy khỏi ca gửi lại đơn sau khi khởi động lại API.
- Codex bổ sung khóa chống trùng theo sinh viên trong `backend/prisma`, logic tính tiền trong `backend/src/modules/orders/checkout.ts`, giao dịch trong Store, DTO, controller, Swagger và đường dẫn lỗi nhập liệu. Codex viết kiểm thử trong `backend/test`, cập nhật `backend/README.md` và [mẫu gửi đơn cho #26](docs/api/issue-24.md).
- Kiểm chứng tự động trên Windows với PostgreSQL trong schema thử riêng. Đã kiểm tra Prisma, build và `pnpm test:integration` với ví dụ OpenAPI 109.000đ, phí tắt, món hết và ẩn, liên hệ sai, quyền sở hữu, hai yêu cầu đồng thời, mất phản hồi, gửi lại sau restart và chặn QR khi còn chờ. Chưa thử trên ứng dụng mobile #26.

## Trạng thái, ETA và bộ đếm hoàn tất đơn (#25)

- Nguyễn Thành Nam phụ trách. Công cụ OpenAI Codex, mức **L3** vì phần lớn thay đổi của #25 và kiểm thử do AI soạn.
- Nam yêu cầu tiếp tục #25 sau #24.
- Codex cập nhật Store, DTO, controller, Swagger, `backend/src/modules/orders`, migration `OrderEvent`, kiểm thử trong `backend/test`, README và [hướng dẫn #27, #28](docs/api/issue-25.md). Đã đối chiếu cách worker của #41 đọc sự kiện đã commit.
- Kiểm chứng tự động trên Windows với Prisma, build, unit test và `pnpm test:integration` trên PostgreSQL riêng. Đã kiểm tra 98 tổ hợp vai trò và trạng thái, ETA 15/20/30, tranh chấp nhận và hủy, hoàn tất đồng thời, ngày hoàn tất, đọc sau restart và cô lập sự kiện khi rollback. Chưa chạy thử hai điện thoại hoặc gửi push thực.

## #32 — Đo tỷ lệ đặt món và lỗi API

- Người phụ trách Minh (hminh1805). OpenAI Codex, mức L3. Minh yêu cầu triển khai và tài liệu giải thích.
- Codex viết bộ đo trong mobile/src/shared/analytics, tích hợp API client, hàm gửi đơn ở mobile/src/features/checkout, cấu hình Firebase Android, kiểm thử và [hướng dẫn đo](docs/testing/32/README.md).
- Kiểm chứng bằng pnpm check, kiểm thử HTTP trên máy, ba tình huống với bộ thu thử và xuất gói JavaScript Android. Cần ghép #26, kiểm tra APK và xác nhận Firebase DebugView trên dự án thử. Chưa đo người dùng thật.

## Tiếp nhận đơn của quán (#27)

- Người phụ trách là Triệu Quốc Tính (`t1nh233`). OpenAI Codex hỗ trợ ở mức **L3 — phần lớn mã ban đầu do AI tạo**.
- Tính chọn triển khai #27 theo kế hoạch, mở PR để nhóm xem trước và đợi các phụ thuộc trước khi merge. Codex viết màn danh sách, chi tiết, nhận hoặc từ chối đơn trong `mobile/src/features/shop-orders/`, nối điều hướng tại `mobile/app/shop/`, thêm thẻ đơn chờ ở màn tổng quan và viết `mobile/test/shop-orders.test.ts`.
- Codex chạy `pnpm check` trên Windows. 21 test mobile và 3 test backend đạt. Bốn test mới bao phủ lựa chọn ETA và lý do, phân trang và phiên bản đơn, cache theo phiên và các phản hồi API theo hợp đồng.
- Codex xuất bundle Expo Web và Android. Chrome với viewport điện thoại và API mô phỏng đã qua các ca tải đơn mới, lọc và phân trang, tải lại sau lỗi, nhận và từ chối đơn, bỏ thao tác lặp và tải lại sau xung đột 409. [Ảnh kiểm thử dùng dữ liệu giả](docs/testing/27/).
- Nguyễn Hữu Thời review #27, hòa giải Tổng quan quán với phiên #52 và kiểm tra nhận đơn với ETA 20 phút trên web bằng tài khoản thử. [Phản hồi review](https://github.com/campusbite-team/CampusBite/pull/51#issuecomment-7938819251)
- Codex (L3) đồng bộ `main` có #24 và #25, tái hiện việc mở lại chi tiết ở lượt thứ hai và đặt danh sách làm màn gốc của stack khi vào chi tiết từ Tổng quan. Chromium với NestJS và PostgreSQL thử đạt hai lượt mở từ Tổng quan rồi quay về danh sách, cùng ca mở và quay lại từ danh sách. `pnpm check` và `pnpm test:integration` đạt. [Ảnh danh sách dùng dữ liệu thử](docs/testing/27/orders-after-home-back.png)
- Codex đồng bộ #51 với `main` có #28 và kiểm thử ba đơn qua hai hồ sơ Chromium tách riêng, NestJS và PostgreSQL 16. Hai phía cùng thấy ETA 20 phút và lý do từ chối “Quá tải”. Khi sinh viên hủy thắng, yêu cầu nhận trả `409`, màn quán tải lại và không còn cho nhận. PostgreSQL chỉ lưu `CANCELLED` cho chuyển trạng thái của đơn hủy. Bài thử cũng qua hai lượt mở chi tiết từ Tổng quan và quay về danh sách. [Biên lai thử phía sinh viên](docs/testing/27/student-rejected-api.png)
- Nguyễn Hữu Thời phát hiện và sửa việc dùng `AbortSignal.throwIfAborted()` trong `mobile/src/features/shop-orders/orderQueries.ts`. Sau sửa, Thời kiểm tra nhận, từ chối, hủy và điều hướng trên máy ảo Pixel 8 Android 15 với API thật. Thời đăng nhập lần lượt hai vai trên cùng một máy ảo và tạo, hủy đơn qua API. Dev build cũ cần thay tạm `expo-crypto` lúc chạy và thay đổi đó chỉ dùng trong máy ảo. [Báo cáo kiểm thử của Thời](https://github.com/campusbite-team/CampusBite/pull/51#issuecomment-7940677601)

## #35 — Thông báo Android cho sinh viên và quán

- Người phụ trách Minh (hminh1805). OpenAI Codex, mức L3. Minh chọn task và yêu cầu tài liệu giải thích.
- Codex viết luồng nhận, đăng ký, kiểm tra phiên và mở đơn trong mobile/src/features/notifications, nối route và màn vào app, bổ sung GET chi tiết đơn theo quán trong backend/src/modules/orders, phiên xem thử cục bộ và kiểm thử.
- Kiểm chứng bằng pnpm check, build backend, kiểm thử client với PostgreSQL, Chrome và xuất gói JavaScript Android. [Kịch bản và giới hạn](docs/testing/35/README.md). Chưa chạy trên Android 13 hoặc nhận push thật. Đã ghép #23, #27 và #28.
- Ngày 2026-12-22, Claude Code (theo yêu cầu của Thời, `thoinguyenhuu`) gộp `main` vào nhánh: chuyển sang phiên #23, dùng API chi tiết đơn quán của #25, bỏ phiên và máy chủ xem thử, cập nhật test.
- Minh (`hminh1805`) dùng OpenAI Codex mức L3. Codex đồng bộ với #51 sau khi gộp vào main, giữ hộp thư và đơn chờ ở `ShopHomeScreen`, đổi đích `NotificationBridge` sang màn đơn của quán và bỏ route, màn đọc đơn tạm cùng truy vấn riêng. Đối chiếu bằng TypeScript, test mobile và bài tích hợp thông báo. Chưa kiểm tra trên Android thật.

## Thực đơn của quán trên H08 (#21)

- Người phụ trách theo issue: Tính (`t1nh233`). Công cụ: OpenAI Codex. Mức **L3 — phần lớn mã và kiểm thử của bản nháp do AI tạo**.
- Phạm vi: route `mobile/app/shop/menu.tsx`, màn hình, thẻ món, kiểm tra dữ liệu và client trong `mobile/src/features/shop-menu/`, cùng `mobile/test/shop-menu.test.ts` và bộ ca API trong `backend/test/shop-menu.integration.mjs`. AI dùng OpenAPI và các component, token của khung mobile hiện có.
- Người yêu cầu chọn #21 và yêu cầu bám quy trình của repo. Phạm vi H08 và API do nhóm xác định trong issue và contract.
- Kiểm thử độc lập do người dùng báo cáo: đã tự mở H08 trên bản web chạy local với API giả lập. Các ca bật/tắt, tải lại trang, lỗi lưu giả lập giữ trạng thái cũ và thử lại đều đạt. Kết quả này ghi nhận phần kiểm thử của người dùng. Mức L3 vẫn mô tả phần mã và kiểm thử tự động do AI tạo.
- Kiểm chứng tự động H08: test với phản hồi Axios giả lập và bản Expo web trên Chrome kiểm tra tải thực đơn, lỗi lưu rồi thử lại, bật/tắt, gạt nhanh và phản hồi GET cũ đến trong lúc lưu.
- Kiểm thử tích hợp do Codex chạy trên checkout tạm dùng backend #43 và PostgreSQL 16: quán A và B nhận đúng thực đơn, yêu cầu sửa món khác quán bị từ chối, thực đơn sinh viên thấy cả hai trạng thái và dữ liệu vẫn đúng sau khi khởi động lại NestJS.
- Bản Expo web ghép S03 từ #44 đã chạy trong Chromium bằng phiên thử do runner local cấp. Sau khi tắt món từ H08, S03 hiển thị hết món và bỏ nút thêm. Khi bật lại, nút thêm xuất hiện lại.
- Nguyễn Hữu Thời đã review phần bật/tắt món và đề nghị dùng phiên #23 đã merge. Codex (L3) đồng bộ PR #48 với `main`, dùng `useCurrentUser()` trong H08, giữ cache theo quán và đời phiên, cập nhật README và bỏ phần đăng nhập riêng của nhánh. [Phản hồi review](https://github.com/campusbite-team/CampusBite/pull/48#issuecomment-7938820047)
- Codex kiểm tra lại sau review trên Windows với NestJS và PostgreSQL 16 thử riêng. `pnpm check` đạt 49 test mobile và 5 test backend. Bài thử Chrome dùng tài khoản được cấp, kiểm tra một lần làm mới phiên sau 401 mô phỏng, lỗi lưu rồi thử lại, trạng thái H08/S03, đổi từ quán A sang quán B và dữ liệu sau khi khởi động lại API. Đã xuất bundle Expo Web và Android. Kiểm thử SecureStore trên Development APK của bản ghép còn chờ. [Ảnh dùng dữ liệu thử](docs/testing/21/).

## #30 — Thông báo đơn hàng

- Minh (`hminh1805`) phụ trách. Công cụ OpenAI Codex, mức L3. Minh chọn phạm vi backend và yêu cầu ghi rõ ca thiếu thiết bị.
- AI viết schema trong `backend/prisma/`, xác thực và phân trang dùng chung trong `backend/src/common/`, cập nhật `modules/orders/`, thêm API, worker và kết nối Expo trong `modules/notifications/`, nối vào Nest, cập nhật cấu hình mẫu, README và bài kiểm thử trong `backend/test/`.
- Kiểm chứng bằng `pnpm check`, build backend, `pnpm test:integration` với PostgreSQL riêng, migration thông báo sau #43, POST/PATCH qua HTTP và Expo giả lập. Cần ghép #18, #24, #25, #35 và lưu bằng chứng đã che dữ liệu khi nhận push thật trên điện thoại.
- Ngày 2026-12-22, Claude Code (theo yêu cầu của Thời, `thoinguyenhuu`) gộp `main` vào nhánh: dùng guard và phiên #18, gắn thiết bị vào `AuthSession`, bỏ bảng thu hồi phiên và route đăng xuất riêng, đổi mốc migration, cập nhật test.
- Ngày 2026-12-22, Minh (`hminh1805`) dùng OpenAI Codex mức L3 để sửa lỗi số tin chưa đọc sau khi nâng cấp. Codex thêm migration `202612220003_historical_notifications`, cập nhật đơn mẫu trong `backend/prisma/seed.mjs`, hướng dẫn trong `backend/README.md` và kiểm thử hồi quy trong `backend/test/notifications.integration.mjs`. Phần này chưa kiểm tra push trên thiết bị thật.

## Mở QR sau khi nhận đơn và đối soát thủ công (#29)

- Người phụ trách theo phân công: Triệu Quốc Tính (`t1nh233`). Công cụ: Antigravity. Mức **L3 — phần lớn mã nguồn, kiểm thử và tài liệu do AI tạo** theo kế hoạch đã duyệt.
- Thành viên quyết định: bám sát `origin/main` và hợp đồng OpenAPI 1.1.0; trả `403 FORBIDDEN` khi sinh viên khác đọc `GET /orders/{orderId}/payment`; cho phép đọc lại QR ở trạng thái `REPORTED` để phục vụ màn chờ `S07W` của #34; không sửa `docs/api/openapi.yaml`, `mobile/` và bảng `Notification`.
- Phạm vi: `backend/src/modules/payments/` (`payment.rules.ts`, `payment.dto.ts`), `backend/src/models.ts` (model Swagger `Payment`), `backend/src/store.ts` (mở bản ghi `Payment` nguyên tử khi nhận đơn QR, `getOrderPayment`, mở rộng `changePayment` thêm `reject`), `backend/src/payment.controller.ts` (thêm `GET /orders/:orderId/payment`, `POST /shops/me/orders/:orderId/payment/reject`, chuẩn hóa `@OrderId()` và decorator Swagger `If-Match`/`412`), `backend/test/payment.test.ts`, `backend/test/payment.integration.mjs`, `backend/test/integration.mjs`, [docs/api/issue-29.md](docs/api/issue-29.md) và `backend/README.md`.
- Kiểm chứng tự động trên Windows với Node 24, Docker Desktop và PostgreSQL 16 (`campusbite_test` cô lập): `pnpm check` (gồm format, lint, typecheck, OpenAPI contract, 60/60 test mobile và 13/13 test backend), `pnpm --dir backend run build` và `pnpm test:integration` đều đạt. Các ca mới gồm chặn QR cho `COD`/`PENDING`/`CANCELLED`/`REJECTED`/`PAID`, tạo `Payment` nguyên tử khi nhận đơn QR, truy cập chéo 401/403/404, validate UUID và `reason`, lặp/stale `If-Match`, từ chối rồi báo lại, tranh chấp đồng thời `confirm` vs `reject` (`[200, 412]`), không đảo đơn đã `PAID`, giữ nguyên `status`/`history` và bền vững sau khi khởi động lại API.
- Khi Tính yêu cầu hoàn thiện #29, Codex ghép `main` có #51, #55 và #46, giữ mã và test Antigravity đã soạn rồi sửa `backend/src/store.ts` và bổ sung hồi quy trong `backend/test/payment.integration.mjs`. Với đơn cũ chưa có `Payment`, bản trước sửa trả hai lỗi `500` trong tám lượt đọc đồng thời. Bản sửa đạt tám lượt `200` với cùng dữ liệu và giữ thao tác đọc không ghi DB. Xác nhận tạo bản ghi audit, gửi lại giữ giá trị audit và hai vai đọc cùng `PAID` sau khi khởi động lại. Codex kiểm tra lại ví dụ JSON và cập nhật hướng dẫn cho #34.

## Giao và hoàn tất đơn của quán (#33)

- Người phụ trách là Triệu Quốc Tính (`t1nh233`). OpenAI Codex hỗ trợ ở mức **L3 — phần lớn bản hiện thực ban đầu do AI tạo**.
- Tính chọn triển khai theo kế hoạch ưu tiên COD và trao đổi về việc mở PR nháp trong lúc chờ tích hợp. Codex đồng bộ nền #27, nối ba mốc giao hàng, trình quay số, xác nhận thanh toán và bộ đếm server trong `mobile/src/features/shop-orders/` và `mobile/src/features/shop-home/`. Codex bổ sung ca kiểm tra trong `mobile/test/shop-orders.test.ts`.
- Codex chạy `pnpm check` trên Windows, đạt 31 test mobile và 3 test backend. Đã xuất bundle Expo Web và Android. Chrome và API mô phỏng đã qua ca COD, ngắt mạng, mất phản hồi sau khi lưu, hai trang quán cùng hoàn tất, phương án xem số khi thiếu trình quay số và điều kiện QR đã thanh toán. [Ảnh dùng dữ liệu giả](docs/testing/33/).
- Codex đồng bộ PR #54 với bản #27 sau review. Màn Tổng quan giữ phiên #23 và điều hướng của #27, đồng thời đọc `completedToday` theo phiên quán. Trên Windows, `pnpm check` đạt 55 test mobile và 8 test backend. Build NestJS, `pnpm test:integration` với PostgreSQL 16 thử riêng và xuất bundle Android đều đạt.
- Codex ghép #28 trong checkout thử riêng, dùng hai phiên quán và một phiên sinh viên trên Chromium với tài khoản thử, NestJS và PostgreSQL 16. Luồng COD giữ ETA 20 phút và đồng bộ đến `COMPLETED`. Khi mất phản hồi sau khi lưu `ARRIVED`, app tải lại đơn và chỉ gửi một `PATCH ARRIVED`. Hai phiên cùng xác nhận bàn giao nhận một `200` và một `409`, tạo đúng một sự kiện hoàn tất, ghi COD `PAID` và tăng bộ đếm một lần. Đơn hủy, từ chối và QR chưa thanh toán không làm tăng bộ đếm. [Minh chứng phía quán](docs/testing/33/shop-completed-api.png) · [Minh chứng phía sinh viên](docs/testing/33/student-completed-api.png)
- Codex đồng bộ #54 với `aee2f11` của #51, gồm bản sửa `signal.aborted` của Thời và #28 trên `main`. `pnpm check` đạt 66 test mobile và 8 test backend. Codex chạy lại luồng COD, ngắt mạng, mất phản hồi và hoàn tất đồng thời trên ba hồ sơ Chromium với API thật khi bỏ `AbortSignal.prototype.throwIfAborted`. Các ca đều đạt. Trình quay số và luồng hai thiết bị thật vẫn cần nghiệm thu.
- Nguyễn Hữu Thời kiểm thử #54 trên máy ảo Android 15 với API thật và phát hiện thao tác bấm hai lần có thể đưa đơn từ `PREPARING` đến `ARRIVED`. Thời đã kiểm tra COD hoàn tất, trình quay số, mất mạng, xung đột giữa hai phiên quán và xác nhận bàn giao lặp. [Phản hồi review](https://github.com/campusbite-team/CampusBite/pull/54#issuecomment-7941663253)
- Theo phản hồi của Thời, Codex thêm bước xác nhận có tên điểm nhận trong `mobile/src/features/shop-orders/screens/ShopOrderScreen.tsx`. Quán chỉ báo `ARRIVED` khi xác nhận trong hộp thoại. Trên Chromium với NestJS và PostgreSQL thử, hai lần bấm cùng vị trí cách 150 ms và 350 ms tái hiện nhảy mốc ở bản cũ. Bản sửa giữ `DELIVERING` khi đóng hộp xác nhận, khóa xác nhận lúc offline và chỉ gửi một `PATCH ARRIVED` khi xác nhận hai lần. Luồng COD đến `COMPLETED`, hai phiên quán hoàn tất đồng thời, `pnpm check` và `pnpm test:integration` đều đạt. [Ảnh dùng dữ liệu thử](docs/testing/33/arrival-confirmation.png)

## CI và triển khai backend (#31)

- Nguyễn Thành Nam phụ trách. OpenAI Codex mức **L3**. Nam yêu cầu triển khai #31.
- Codex bổ sung kiểm tra Docker trong `.github/workflows/ci.yml`, đóng gói Prisma, cấu hình Render, health controller, khởi động API, cấp tài khoản thử, kiểm thử trong `backend/test` và [hướng dẫn triển khai](backend/deploy/README.md).
- Đã chạy `pnpm check`, build, integration và `pnpm --dir backend test:container` trên Windows. Docker thử hai vai xử lý đơn COD đủ năm mốc, nhận 503 khi ngắt PostgreSQL và 200 sau khi DB phục hồi. Sau khi restart, hai phía đọc đúng biên lai, lịch sử và thực đơn. Kiểm tra log không thấy mật khẩu thử hoặc JWT. Chưa triển khai và kiểm tra URL HTTPS công khai.

## Tự deploy API lên VPS (#31)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo**. Phần image, health check và kiểm thử phát hành do Nguyễn Thành Nam phụ trách, xem mục riêng.
- Thành viên quyết định: dùng VPS và tên miền riêng, build trên GitHub Actions, VPS chỉ nhận image.
- Phạm vi: `.github/workflows/cd.yml`, `backend/deploy/vps/`, điều kiện bỏ qua việc thừa trong `ci.yml`, `cd.yml` và `apk.yml`.
- Kiểm chứng: `test:integration`, `test:container`, đặt và xử lý một đơn qua HTTPS công khai, khởi động lại rồi đối chiếu, thử khóa deploy bị từ chối và thử tự quay về khi image hỏng.

## Build và phát hành APK Android (#36)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo**.
- Thành viên quyết định: build APK release trên GitHub Actions cùng luồng CD, dùng API trên VPS.
- Phạm vi: `.github/workflows/apk.yml`, `mobile/app.config.ts`, mục tải APK trong README, sửa lần chạm đầu trong `mobile/src/features/shop-orders/screens/ShopOrderScreen.tsx`.
- Kiểm chứng: chạy hai vai trò trên máy ảo Android 15, kết quả ở `docs/testing/36/README.md`. Chưa thử trên điện thoại thật.

## Kết nối Expo và Firebase thật (#30, #32, #35)

- Người phụ trách phần kết nối: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo**. Mã gửi, nhận thông báo và đo số liệu do Minh phụ trách, xem các mục riêng.
- Thành viên thực hiện: đăng nhập Google và Expo, đứng tên hai dự án. Claude Code tạo dự án trên trình duyệt, cấu hình khóa và GitHub Secrets.
- Phạm vi: mã dự án trong `mobile/app.config.ts`, `EXPO_PUSH_ENABLED` trong `backend/deploy/vps/compose.yaml`.
- Kiểm chứng: [push thật](docs/testing/35/README.md) và [số liệu trên Firebase](docs/testing/32/README.md) bằng hai máy ảo.

## QR sinh viên và đối soát quán (#34)

- Người phụ trách là Triệu Quốc Tính (`t1nh233`). OpenAI Codex hỗ trợ mức L3, soạn phần lớn mã và kiểm thử. Tính yêu cầu hiện thực theo kế hoạch bám thiết kế A2 và API #29.
- Codex bổ sung phần thanh toán trong `mobile/src/features/payments`, nối vào chi tiết của sinh viên trong `mobile/src/features/orders` và H11 của quán trong `mobile/src/features/shop-orders`. Tái dùng phiên, query, component và token hiện có. S07 và H11 dùng hộp thoại trong chi tiết đơn. S09Q, S07W và S09P hiển thị theo `status` và `paymentStatus` của server. QR giữ `testOnly: true` và hiện tên quán từ đơn theo hợp đồng #29.
- Codex thêm `mobile/test/qr-payment.test.ts`, chạy `pnpm check` với 78 test mobile và 13 test backend, build NestJS, xuất bundle Expo Web và Android, chạy `pnpm test:integration` trên PostgreSQL 16 riêng. Chromium với tài khoản thử đã qua các ca khóa QR, sao chép, lỗi 503, từ chối và báo lại, `412` khi đơn đổi mốc, tự cập nhật ở phiên quán thứ hai và đọc lại `PAID` sau khi mở lại. [Ảnh QR sinh viên](docs/testing/34/student-qr.png) · [Ảnh đối soát quán](docs/testing/34/shop-reconciliation.png)
- Nguyễn Hữu Thời đọc mã và phát hiện hai lỗi khi tải ngầm. Codex đồng bộ PR với `main` sau khi #54 và #58 được gộp, bỏ khóa ô lý do chỉ vì đang tải ngầm trong `ShopOrderScreen.tsx` và giữ hộp QR mở qua các bước giao trong `OrderPayment.tsx`. [Phản hồi review](https://github.com/campusbite-team/CampusBite/pull/61#issuecomment-7950566704)
- Sau sửa, `pnpm check` đạt 93 test mobile và 13 test backend. Build NestJS, `pnpm test:integration` với PostgreSQL 16 riêng và xuất bundle Expo Web, Android đều đạt. Trên Chromium, ô lý do giữ focus khi tải ngầm, hộp QR giữ nội dung khi đơn chuyển sang `DELIVERING`, lệnh báo chuyển dùng `If-Match` mới và phiên quán thứ hai chỉ mở được thao tác hoàn tất sau khi nhận `PAID`.
- Codex chuẩn bị kiểm thử Android 15 trên nhánh QA riêng theo yêu cầu của Tính. Bản cài dùng mã `d43a166`, API NestJS với PostgreSQL 16 cô lập và hai tài khoản thử. Các ca gồm giữ hộp QR khi quán bắt đầu giao, Clipboard, giữ focus và bàn phím khi tải ngầm, đối soát và hoàn tất sau `PAID`. Kết quả từng ca và lần chạy được ghi trong [PR #61](https://github.com/campusbite-team/CampusBite/pull/61).
- Claude Code (L3), theo yêu cầu của Nguyễn Hữu Thời, chạy lại hai ca Android của #34 trên máy ảo Android 13 và 15, rồi sửa `mobile/src/features/payments/PaymentDialog.tsx` vì bàn phím che ô lý do từ chối. Chưa thử trên điện thoại thật.

## Thông báo kết quả thanh toán QR (#65)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo**.
- Phạm vi: `backend/src/modules/notifications/`, `changePayment` trong `backend/src/store.ts`, migration `202612220005_payment_notifications`.
- Kiểm chứng: `test:integration` với PostgreSQL gồm từ chối, báo lại, xác nhận, xung đột version, rollback và push đã lỗi thời.

## Đăng ký tài khoản sinh viên trên app (#81)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo**.
- Phạm vi: `mobile/src/features/auth/`, `mobile/app/register.tsx`, `mobile/app/login.tsx`. API đăng ký có sẵn từ #18.
- Kiểm chứng: `mobile/test/auth.test.ts` và chạy trên máy ảo Android 15, kết quả ở `docs/testing/81/README.md`.

## Nhắc thanh toán và xuất ảnh QR cho sinh viên (#74)

- Người phụ trách theo issue là Triệu Quốc Tính (`t1nh233`). OpenAI Codex, mức L3. Người yêu cầu duyệt kế hoạch bám #34 và yêu cầu triển khai, nghiệm thu.
- Codex sửa `OrderScreen.tsx` và `OrderPayment.tsx`, bổ sung xuất PNG trong `mobile/src/features/orders/qr-image.ts`, cấu hình Expo SDK 55, lockfile và ca hồi quy thanh toán. Dùng dữ liệu QR thử và các thao tác đối soát hiện hành.
- Đã chạy `pnpm check`, xuất bundle Web và Android, thử hai tài khoản trên Chrome với NestJS và PostgreSQL 16 riêng, kiểm tra fallback xuất ảnh với module thiết bị giả lập. Xem [ca thử và ảnh](docs/testing/74/README.md). Kiểm tra lưu và chia sẻ trên APK Android cần thiết bị hoặc máy ảo chạy bản native mới.

## Công tắc nhận đơn của quán (#78)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo**.
- Thành viên quyết định: làm công tắc thật thay vì ẩn đi.
- Phạm vi: `mobile/src/features/shop-home/`, phần đọc `/shops/me` trong `mobile/src/features/shop-orders/`, tải lại danh sách trong `DiscoverScreen.tsx`, `mobile/app/shop/report.tsx`. API có sẵn.
- Kiểm chứng: `mobile/test/shop-availability.test.ts` và chạy trên máy ảo Android 15, kết quả ở `docs/testing/78/README.md`.

## Chống chạm đúp đặt đơn và cỡ chữ lớn (#73, #80)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo**.
- Phạm vi: `CartScreen.tsx`, `CheckoutScreen.tsx`, `PickupSelector.tsx`.
- Kiểm chứng: chạy trên máy ảo Android 15, kết quả ở `docs/testing/73/README.md`.

## Thống nhất câu chữ, định dạng và hộp thoại (#79)

- Người phụ trách: Nguyễn Hữu Thời. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo**.
- Phạm vi: `mobile/src/shared/` (`format.ts`, `orderTerms.ts`, `ui/dialog.ts`, `ui/DialogSheet.tsx`, `ui/DialogHost.tsx`), nhãn ở các màn của hai vai trò, bảng thuật ngữ trong `design/design-system.md`, một tiêu đề push ở backend.
- Kiểm chứng: `mobile/test/dialog-format.test.ts` và chạy trên máy ảo Android 15, kết quả ở `docs/testing/79/README.md`.

## Mã đơn ngắn, ảnh món, nhắc bật thông báo và đơn không thành (#72, #75, #76, #77)

- Issue giao cho Nguyễn Thành Nam (#72, #77) và Trương Hoàng Minh (#75, #76). Nguyễn Hữu Thời nhận làm thay. Công cụ: Claude Code. Mức: **L3 — phần lớn do AI tạo**.
- Phạm vi: `backend/src/order-code.ts`, `createOrder` trong `backend/src/store.ts`, `orderCode` trong API thông báo, `backend/prisma/seed.mjs`, `site/food/`, `mobile/src/features/orders/`, `mobile/src/features/notifications/`.
- Ảnh món từ Wikimedia Commons, nguồn và giấy phép ở `site/food/CREDITS.md`. Hai ảnh quán do AI tạo từ Assignment 2.
- Kiểm chứng: `pnpm check`, `pnpm test:integration` và chạy trên máy ảo Android 13, kết quả ở `docs/testing/72/README.md`.
## Màu trạng thái và số đơn chờ của quán (#92, PR #93)

- Người phụ trách: Trương Hoàng Minh (`hminh1805`). Công cụ hỗ trợ: OpenAI Codex. Mức: **L1 — AI hỗ trợ gợi ý vị trí, chẩn đoán lỗi; sinh viên tự viết mã và kiểm thử**.
- Phạm vi: `mobile/app/shop/_layout.tsx`, `mobile/src/shared/ui/RoleTabs.tsx` và `mobile/src/features/shop-orders/` (phân bốn nhóm màu cho bảy trạng thái đơn, hiển thị badge số đơn `PENDING`, giữ thanh tab khi tải tài khoản lỗi).
- Kiểm chứng: thử trực tiếp hai vai trên laptop và điện thoại; kiểm tra tự động qua trình duyệt với API giả lập và `pnpm check`.

## Đăng ký quán ăn và thiết lập thực đơn (#90, PR #91)

- Người phụ trách: Nguyễn Hữu Thời (`thoinguyenhuu`). Công cụ: Claude Code. Mức: **L3 — phần lớn mã nguồn và kiểm thử do AI tạo**.
- Phạm vi: `backend/` (endpoint đăng ký quán, thiết lập thực đơn ban đầu), `mobile/src/features/auth/`, `mobile/src/features/shop-menu/`, nối điều hướng đăng ký quán và danh sách thực đơn.
- Kiểm chứng: `pnpm check`, `pnpm test:integration`, chạy thử trên máy ảo Android 15 và điện thoại Samsung Galaxy S24+.

## Chuẩn hóa giao diện theo thói quen mobile app (PR #94)

- Người phụ trách: Nguyễn Hữu Thời (`thoinguyenhuu`). Công cụ: Antigravity (Gemini). Mức: **L2 — AI thực hiện dựa trên phân tích anti-pattern và phản hồi kiểm tra thực tế của thành viên**.
- Thành viên thực hiện: rà soát từng màn hình trên thiết bị Android, chỉ ra các lỗi hiển thị thực tế (tab indicator bị vuông trên Fabric, câu chữ thử nghiệm không phù hợp màn thanh toán QR, và 5 màn hình còn thói quen web), duyệt kiến trúc điều hướng và kiểm tra ảnh so sánh trước/sau.
- Phạm vi: `mobile/app/` (tách màn chi tiết/biểu mẫu lên root stack, thay tab Báo cáo trống bằng tab Tài khoản), `mobile/src/shared/` (`Toast`, `SegmentedControl`, `DialogSheet` hỗ trợ vuốt để đóng, `RoleTabs`), `mobile/src/features/` (gộp Giỏ hàng và Thanh toán thành `Xác nhận đơn`, đăng ký quán 2 bước, bản đồ tĩnh điểm hẹn cố định, nút `Đặt lại`, bộ lọc `Đang mở` / `Miễn phí giao`, nút sao chép QR gọn kèm Toast).
- Kiểm chứng: `pnpm --dir mobile format:check`, `typecheck`, `lint`, `test` (108/108 ca đạt), CI `Check application` đạt và kiểm tra trực quan từng màn hình trên máy ảo Android 15.

## Tích hợp bộ nhận diện thương hiệu mobile (PR #95)

- Người phụ trách: Nguyễn Hữu Thời (`thoinguyenhuu`). Công cụ: Antigravity (Gemini). Mức: **L2 — thành viên cung cấp bộ tài nguyên thiết kế và đối chiếu trực quan; AI cấu hình tích hợp và xử lý tiền kỳ tài nguyên Android**.
- Phạm vi: `mobile/assets/brand/` (`icon.png`, `adaptive-foreground.png`, `adaptive-background.png`, `adaptive-monochrome.png`, `notification-icon.png`, `logo-horizontal.png`, `splash-logo.png`), `mobile/app.config.ts`, `mobile/app/_layout.tsx`, `mobile/src/features/auth/LoginScreen.tsx`.
- Kiểm chứng: `pnpm --dir mobile format:check`, `typecheck`, `lint`, `test` (108/108 ca đạt), `expo prebuild --platform android --no-install --clean` (xác minh tài nguyên sinh ra không có viền xám ở góc splash) và chạy thử APK trên máy ảo Android 15.
