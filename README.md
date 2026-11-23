# CampusBite

**Ứng dụng đặt đồ ăn siêu cục bộ tại Làng Đại học**

CampusBite là dự án ứng dụng đặt đồ ăn hướng đến sinh viên và các cửa hàng ăn uống tại khu vực Làng Đại học. Dự án tập trung vào việc hỗ trợ sinh viên đặt món thuận tiện hơn, đồng thời chuẩn hóa quy trình tiếp nhận và xử lý đơn hàng của cửa hàng.

> **Project status:** Product Discovery & MVP Preparation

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

Dự án đang trong giai đoạn Product Discovery và chuẩn bị MVP.

Các hướng chức năng đang được xem xét gồm:

- Xem cửa hàng và món ăn.
- Tạo đơn hàng.
- Tiếp nhận và xử lý đơn hàng tại cửa hàng.
- Cập nhật và hiển thị trạng thái đơn hàng.

Đây là phạm vi dự kiến để tiếp tục đánh giá, không phải cam kết rằng tất cả chức năng đã được triển khai hoặc xác thực. Những tính năng ngoài phạm vi MVP sẽ được xem xét sau khi nhóm thống nhất yêu cầu và công nghệ.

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

Trang giới thiệu dự án dùng cho Assignment 2 (tiêu chí H): trình bày vấn đề, người dùng mục tiêu, giá trị, tính năng MVP, các màn hình đã chọn và hai liên kết Behance / Figma.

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
- Trang sống tại: `https://campusbite-team.github.io/CampusBite/` (sau lần deploy đầu tiên).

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
