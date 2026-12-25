# CampusBite

**Ứng dụng đặt đồ ăn siêu cục bộ tại Làng Đại học**

CampusBite là dự án ứng dụng đặt đồ ăn hướng đến sinh viên và các cửa hàng ăn uống tại khu vực Làng Đại học. Dự án tập trung vào việc hỗ trợ sinh viên đặt món thuận tiện hơn, đồng thời chuẩn hóa quy trình tiếp nhận và xử lý đơn hàng của cửa hàng.

> Nhóm đang phát triển ứng dụng. Backend hiện tại là bản demo, chưa hỗ trợ đầy đủ các chức năng bên dưới.
>
> Dành cho thành viên nhóm: [Công nghệ và quy ước viết code](CONTRIBUTING.md) · [Đặc tả API và ví dụ](docs/api/openapi.yaml) · [Khai báo sử dụng AI](AI_ASSISTANCE.md)

## Chạy ứng dụng từ bản clone mới

Cần Node 22.13 trở lên, pnpm 10.28.2 và Docker Compose. Chạy từ thư mục gốc. Chỉ sao chép file mẫu nếu chưa có `.env` riêng.

```sh
pnpm install --frozen-lockfile
cp -n backend/.env.example backend/.env
cp -n mobile/.env.example mobile/.env
docker compose up -d --wait postgres
pnpm db:migrate
pnpm db:seed
pnpm --dir backend auth:setup
pnpm dev:backend
```

Mở `http://localhost:3000/docs` để thử API hoặc `/docs-json` để lấy Swagger. Đăng nhập bằng `POST /api/v1/auth/login` với `student1@example.invalid` hoặc `shop1@example.invalid` và mật khẩu tương ứng trong `backend/.env.auth.local`. Dán riêng `accessToken` vào **Authorize**. Xem [phiên và phân quyền cho mobile #23](docs/api/issue-18.md).

- `pnpm db:migrate` áp dụng migration còn thiếu. `pnpm db:seed` tạo dữ liệu mẫu và giữ nguyên bản ghi đã có. Chạy seed trên DB local dành cho demo. Hai quán có phí thực thu 5.000đ và 0đ, mỗi quán có một tài khoản và món còn/hết. Có hai sinh viên, hai điểm nhận và đơn QR thử CB8843. Không chuyển tiền thật.
- `pnpm --dir backend auth:setup` sinh khóa JWT và cấp mật khẩu ngẫu nhiên cho bốn tài khoản mẫu chưa có mật khẩu. Chạy lại giữ nguyên khóa và mật khẩu đã cấp. Giữ file `.env.auth.local` trên máy, không đưa vào Git, ảnh chụp hoặc log.
- Nếu đã dùng `db:push` trước #16, đọc [hướng dẫn nâng cấp](backend/README.md#nâng-cấp-db-local-cũ) trước khi migrate. Không xóa volume.
- Trên PowerShell dùng `if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }` thay cho lệnh `cp -n`. Làm tương tự cho mobile.
- Xem [đối chiếu Swagger tại #16](docs/api/issue-16.md), [test khởi động lại API](backend/README.md#kiểm-thử) và [hướng dẫn thử QR](backend/README.md#thử-đối-soát-qr-sau-review-43). Hai thao tác báo chuyển và xác nhận dùng phiên đúng vai trò cùng header `If-Match`.

Mở terminal khác, sửa `EXPO_PUBLIC_API_URL` trong `mobile/.env` cho đúng thiết bị: Android Emulator dùng `http://10.0.2.2:3000/api/v1`, trình duyệt trên máy dev dùng `http://localhost:3000/api/v1`. Với điện thoại thật, dùng URL HTTPS truy cập được từ điện thoại. Không đặt secret vào biến `EXPO_PUBLIC_*`.

- `pnpm dev:mobile` mở Metro cho thiết bị đã cài Development APK của nhóm. Không dùng Expo Go. Khi cần tạo APK dev mới, người phụ trách đăng nhập Expo, liên kết project rồi chạy `pnpm dlx eas-cli build --platform android --profile development` từ `mobile/`. Lệnh build thủ công có dùng quota.
- `pnpm --dir mobile exec expo start --web` để xem giao diện không cần APK. Bản web không kiểm tra được push hay Firebase native.
- Thư viện native mới (`@react-native-community/netinfo` từ #17) chỉ có trong APK dev build sau khi thêm. APK build trước đó phải build lại.
- Route: màn sinh viên trong `mobile/app/student/`, màn quán trong `mobile/app/shop/`. Màn xem tiếp nội dung của một tab nằm trong stack riêng của tab đó để thanh tab luôn hiện và đổi tab không mất chỗ đang xem, ví dụ tab Khám phá `student/(discover)/` gồm chi tiết quán `restaurants/[id]/index.tsx` và chi tiết món `restaurants/[id]/dishes/[dishId].tsx`; bấm lại tab đang mở thì về đầu stack. Luồng cần tập trung (chọn điểm nhận `pickup.tsx`, giỏ `cart.tsx`, thanh toán `checkout.tsx`) đặt thẳng trong `mobile/app/` và mở toàn màn, ẩn thanh tab. File route chỉ re-export screen từ `mobile/src/features/<tính năng>/screens/`. Tab mới thêm vào danh sách trong `_layout.tsx` của vai trò đó.
- Giỏ hàng (`mobile/src/stores/cart.ts`) chỉ chứa món của một quán, tối đa 10 món khác nhau, mỗi món 1–20 phần, ghi chú tối đa 200 ký tự, theo schema `PreviewInput` của contract. Thêm món quán khác thì app hỏi trước khi xoá giỏ cũ. Giỏ và điểm nhận được lưu trên máy theo từng tài khoản (`mobile/src/stores/draft.ts`) nên tắt app mở lại vẫn còn. Tự đăng xuất thì xoá giỏ và giữ điểm nhận cho lần sau; phiên hết hạn thì giữ cả hai. Mở giỏ là tải lại quán, thực đơn và điểm nhận để cập nhật giá, phí, món hết.
- Đặt đơn (`mobile/src/features/checkout/`): tổng tiền lấy từ `POST /orders/preview`. Trước khi gửi `POST /orders`, app lưu `Idempotency-Key` và nội dung yêu cầu cùng chỗ với giỏ. Mất phản hồi thì gửi lại đúng khoá đó, kể cả sau khi app bị tắt; sửa giỏ, ghi chú, điểm nhận hoặc cách trả thì dùng khoá mới. Giỏ chỉ bị xoá khi server trả 201.
- Đăng nhập bằng tài khoản sinh viên hoặc quán đã được cấp. App mở giao diện theo vai trò của phiên. Chọn **Đăng xuất** ở màn Cá nhân hoặc Tổng quan quán để đổi sang tài khoản khác. Development APK giữ refresh token và hồ sơ trong SecureStore. Bản web giữ phiên trong bộ nhớ và cần đăng nhập lại khi tải lại trang.
- Firebase cần đường dẫn `GOOGLE_SERVICES_JSON` khi build Android cho `vn.campusbite.app`. Không commit file cấu hình. Cài thư viện không đồng nghĩa đã thu thập được số liệu.

### Tải và phát hành APK

- **Bản phát hành:** [tải campusbite.apk](https://github.com/campusbite-team/CampusBite/releases/latest/download/campusbite.apk). Mở file trên điện thoại Android rồi cho phép cài từ nguồn này. Sinh viên tự đăng ký tài khoản trong app. Để thử phía quán, dùng `shop1@example.invalid`, mật khẩu xin riêng người phụ trách VPS.
- **Bản thử mới nhất từ `main`:** [tải campusbite.apk](https://github.com/campusbite-team/CampusBite/releases/download/apk-main/campusbite.apk). Hai bản dùng chung khóa ký và API, số liệu Firebase của bản thử mang nhãn `test`.
- [`apk.yml`](.github/workflows/apk.yml) build và ký APK trên GitHub Actions sau khi CI đạt trên `main`, bỏ qua nếu phần app không đổi. Để phát hành, tăng `version` trong `mobile/package.json`, merge, rồi gắn tag trùng phiên bản trên `main`: `git tag vX.Y.Z && git push origin vX.Y.Z`.
- Khóa ký nằm trong GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`), người phụ trách #36 giữ bản gốc. Mất khóa thì bản mới không cài đè được bản cũ.
- Khi chưa có secret `GOOGLE_SERVICES_JSON`, APK không nhận push và không gửi số liệu Firebase.

Kiểm tra trước khi mở PR: `pnpm check`. Xem [hướng dẫn test tích hợp](CONTRIBUTING.md#4-kiểm-tra-trước-pr).

## 1. Problem Statement

Sinh viên tại khu vực Làng Đại học có nhu cầu đặt đồ ăn thuận tiện, dễ theo dõi tình trạng đơn hàng và kiểm soát chi phí. Trong khi đó, các cửa hàng có thể sử dụng nhiều kênh khác nhau để tiếp nhận đơn, khiến việc quản lý đơn hàng trở nên khó khăn khi lượng đơn tăng.

CampusBite hướng đến việc giải quyết các vấn đề này thông qua một nền tảng kết nối sinh viên với cửa hàng trong phạm vi địa phương.

Các vấn đề và giả thuyết của dự án sẽ tiếp tục được kiểm chứng thông qua nghiên cứu người dùng và quá trình phát triển MVP.

## 2. Proposed Solution

CampusBite hướng đến hai nhóm người dùng chính:

- **Sinh viên:** tìm kiếm món ăn, tạo đơn hàng và theo dõi trạng thái đơn theo phạm vi chức năng của MVP.
- **Cửa hàng:** tiếp nhận, xem và cập nhật trạng thái xử lý đơn hàng thông qua quy trình thống nhất.

Các chức năng cụ thể sẽ được xác định và điều chỉnh dựa trên kết quả nghiên cứu, nguồn lực của nhóm và tiến độ dự án.

## 3. Project Objectives

- Nghiên cứu nhu cầu và khó khăn của sinh viên khi đặt đồ ăn tại Làng Đại học.
- Tìm hiểu quy trình tiếp nhận và xử lý đơn hàng của các cửa hàng.
- Xác định phạm vi MVP dựa trên bằng chứng và các giả thuyết cần kiểm chứng.
- Phát triển và đánh giá một phiên bản MVP có thể kiểm thử.
- Ghi nhận phản hồi để cải tiến giải pháp theo từng giai đoạn.

## 4. Current Scope

**Sinh viên** đăng ký tài khoản, xem thực đơn, chọn món và điểm nhận. Trước khi đặt, sinh viên thấy tiền món, phí giao và tổng tiền. Sau khi đặt, sinh viên có thể hủy khi quán chưa nhận, theo dõi giờ giao dự kiến, nhận thông báo và xem lại đơn cũ.

**Cửa hàng** thêm món, sửa giá và ảnh, ẩn món khỏi thực đơn hoặc đánh dấu tạm hết. Quán có thể ngừng nhận đơn mới, bật hoặc tắt phí giao và đặt một mức phí chung cho mọi điểm nhận. Quán có thể từ chối đơn kèm lý do hoặc nhận đơn, hẹn giờ giao và báo cho sinh viên khi đã tới điểm nhận.

Bản thử nghiệm cho phép chọn trả khi nhận món hoặc thử quy trình chuyển khoản bằng mã QR. **Không chuyển tiền thật.**

Xem [thiết kế và lý do chọn tính năng](https://github.com/campusbite-team/CampusBite/wiki/11-%E2%80%90-Assignment-2-Design-%26-Scope-Alignment) và [tiến độ thực hiện](https://github.com/orgs/campusbite-team/projects/5).

## 5. Documentation

Tài liệu dự án được quản lý trong GitHub Wiki.

- [Project Wiki](https://github.com/campusbite-team/CampusBite/wiki): tài liệu Product Discovery, nghiên cứu người dùng, quyết định sản phẩm, Business Canvas, MVP Scope, User Stories, User Flows và Project Plan.
- [Source Code Repository](https://github.com/campusbite-team/CampusBite): mã nguồn và các tài liệu liên quan của dự án.
- [Design System](design/design-system.md): token màu/typography, quy ước shape & spacing, danh mục component kế thừa Cook UI Kit và component bổ sung. Bản máy đọc được: [tokens.json](design/tokens.json).

## 6. Project Management

- [GitHub Organization](https://github.com/campusbite-team): không gian cộng tác của nhóm.
- [CampusBite - MVP Development](https://github.com/orgs/campusbite-team/projects/5): bảng quản lý công việc, trạng thái, mức độ ưu tiên và tiến độ.
- [Issues](https://github.com/campusbite-team/CampusBite/issues): danh sách công việc và vấn đề cần xử lý.
- [Milestones](https://github.com/campusbite-team/CampusBite/milestones): các giai đoạn phát triển của dự án.

Nhóm sử dụng Issues để mô tả công việc cụ thể, Milestones để nhóm các công việc theo giai đoạn và GitHub Projects để theo dõi tiến độ thực hiện.

## 7. Development Approach

CampusBite được phát triển theo từng giai đoạn:

1. **Project Foundation:** xây dựng nền tảng dự án và nghiên cứu vấn đề.
2. **MVP Design & Preparation:** hoàn thiện yêu cầu, User Stories, User Flows và chuẩn bị môi trường phát triển.
3. **Core Ordering Flow:** triển khai luồng đặt món cốt lõi.
4. **Shop Order Processing:** triển khai luồng tiếp nhận và xử lý đơn hàng.
5. **Integration & Testing:** tích hợp và kiểm thử.
6. **Evaluation & Iteration:** đánh giá kết quả và cải tiến.

Kế hoạch chi tiết sẽ được cập nhật theo quyết định thực tế của nhóm và kết quả kiểm thử.

## 8. Evidence & Limitations

Các quyết định sản phẩm cần được liên kết với bằng chứng thu thập được. Kết quả khảo sát sinh viên hiện có là một nguồn tham khảo ban đầu; nhu cầu và quy trình của cửa hàng vẫn cần được tìm hiểu thêm.

Nhóm sẽ phân biệt kết quả đã quan sát được với giả thuyết chưa được xác thực, đồng thời cập nhật phạm vi MVP khi có bằng chứng mới.

## 9. Landing page

Trang Assignment 3 kế thừa thiết kế của Assignment 2. Trang có nút tải APK Android, hướng dẫn cài đặt, ảnh chạy thử, poster A0 và liên kết góp ý công khai qua GitHub Issues. Liên kết Figma và Behance nằm ở chân trang.

- Nút tải và mã QR trên poster dùng `releases/latest/download/campusbite.apk`. Khi phát hành cần giữ nguyên tên tệp APK. Tệp `site/CampusBite-A0.pdf` được chép sang `dist/` trong lúc build.
- Màn Khám phá dùng dữ liệu mẫu từ bản Expo web ở khung nhìn 390 × 844. Trang giới thiệu dùng ảnh chụp 3×. Poster A0 giữ bố cục của màn này, nhúng phông chữ và biểu tượng dạng vector để có thể phóng to. Ảnh món ăn và quán vẫn là ảnh gốc. Bốn ảnh còn lại lấy từ các ca thử trong `docs/testing/` gồm `19/dish.png`, `26/cod.png`, `27/orders.png` và `33/student-completed-api.png`.

- Nguồn: `site/` (HTML/CSS/JS thuần, GSAP + ScrollTrigger + Lenis đặt trong `site/vendor/`, font self-host trong `site/assets/fonts/`).
- Build ra `dist/` bằng script không phụ thuộc package ngoài:

```bash
# Link Behance/Figma lấy từ biến môi trường; .env chỉ dùng khi chạy local
cp .env.example .env    # rồi điền FIGMA_URL, BEHANCE_URL
node scripts/build-site.mjs
python3 -m http.server 8099 -d dist   # xem tại http://127.0.0.1:8099
```

- Mọi href Behance/Figma trong `site/index.html` là placeholder `{{FIGMA_URL}}` / `{{BEHANCE_URL}}`. Khi build, giá trị được thay từ biến môi trường; biến trống thì nút vẫn hiện nhưng bấm vào sẽ báo "đang hoàn thiện" thay vì dẫn tới link chết.
- Deploy: workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) build rồi deploy lên GitHub Pages khi push `main`. Cần đặt biến `FIGMA_URL`, `BEHANCE_URL` ở **Settings → Secrets and variables → Actions → Variables**, và chọn **Settings → Pages → Source: GitHub Actions** (bước này phải làm trong UI, token hiện tại không có quyền admin để bật).
- Trang sống tại: `https://campusbite-team.github.io/CampusBite/`.

### Chạy bằng Docker

```bash
docker build -t <dockerhub-user>/campusbite-landing:latest \
  --build-arg FIGMA_URL="https://www.figma.com/design/..." \
  --build-arg BEHANCE_URL="https://www.behance.net/..." .
docker run -p 8080:8080 <dockerhub-user>/campusbite-landing:latest
```

- Multi-stage: `node:22-alpine` build → `nginx:1.27-alpine` phục vụ file tĩnh ở cổng `8080`, có `/healthz`.
- Link Behance/Figma là **build-time args** (không phải env runtime) vì trang là file tĩnh; muốn đổi link thì build lại ảnh.
- `docker/nginx.conf`: gzip, `Cache-Control: no-cache` cho HTML, `immutable` 1 năm cho `/assets/` và `/vendor/`, kèm `nosniff`, `SAMEORIGIN` và `strict-origin-when-cross-origin`.

### Deploy lên Vercel

Vercel không chạy Docker image — nó build từ repo. Cấu hình đã có trong [`vercel.json`](vercel.json): build command `node scripts/build-site.mjs`, output `dist`. Chỉ cần import repo và đặt env `FIGMA_URL`, `BEHANCE_URL` (Production + Preview), không cần build step nào khác.


## 10. Team

CampusBite là dự án nhóm được thực hiện trong khuôn khổ học phần. Thành viên, vai trò và phân công công việc được quản lý thông qua GitHub Organization và GitHub Projects.
