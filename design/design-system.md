# CampusBite — Design System

Design system của CampusBite được **kế thừa từ Cook UI Kit** (Figma Community) và chỉ thay lớp màu + bổ sung component còn thiếu. Mọi thay đổi dưới đây đã được áp trực tiếp vào file Figma, không phải đề xuất.

- File: `Cook - Food & Drink Delivery Mobile App UI Kit Free (Community)`
- Collection màu: `CampusBite · Color` (mode `Light`)
- Frame luồng: `CampusBite · Core Ordering Flow`
- Frame component: `CampusBite · Components`
- Backup trước khi sửa: `CampusBite · Core Ordering Flow (v1 backup)`
- Frame cũ không dùng: `CampusBite · v2 (legacy — chỉ 1/4 màn, không dùng)`

Palette lấy từ [Colorhunt #425B9A #76C0EC #FFF6DC #FF95A5](https://colorhunt.co/palette/425b9a76c0ecfff6dcff95a5) — 4 màu gốc giữ nguyên hex, các màu chữ phụ được derive để đạt WCAG AA.

## 1. Color

| Token | Hex | Dùng cho |
|---|---|---|
| `brand/primary` | `#425B9A` | nền CTA, chip active, icon active, timeline đã xong |
| `brand/sky` | `#76C0EC` | cover/hero, avatar, map, pill "Đang mở" |
| `brand/pink` | `#FF95A5` | badge khuyến mãi, điểm nhấn, ring |
| `surface/app` | `#FFF6DC` | nền màn hình |
| `surface/card` | `#FFFFFF` | card, list row, tab bar, bottom bar |
| `surface/subtle` | `#F4F5F7` | placeholder ảnh, nền khu component |
| `text/primary` | `#425B9A` | chữ chính (6.09:1 trên nền app) |
| `text/secondary` | `#5C6B90` | chữ phụ (4.92:1) |
| `text/disabled` | `#8590AC` | placeholder input, trạng thái tắt |
| `text/on-brand` | `#FFFFFF` | chữ trên nền primary (6.57:1) |
| `text/on-sky` | `#2F4372` | chữ trên nền sky (4.86:1) |
| `text/on-accent` | `#2C3A63` | chữ trên nền pink (5.33:1) |
| `border/subtle` | `#E8DFC8` | divider/viền nhẹ (trang trí) |
| `state/success` | `#00875A` | dấu đã kiểm chứng, trạng thái xong |
| `icon/muted` | `#C1C7D0` | icon phụ trong input |
| `overlay/scrim` | `#425B9A` | phủ 45–50% trên ảnh |

**Luật màu**

1. Không tạo màu chữ phụ bằng `opacity` — dùng `text/secondary` / `text/disabled`. (Bản v1 dùng 9 mức opacity 0.35–0.65, cho ra contrast 1.69–2.92:1, fail WCAG.)
2. Chữ trên nền màu phải dùng đúng cặp `on-*` tương ứng, không dùng `#425B9A` chồng lên `#76C0EC`/`#FF95A5`.
3. Màu nằm ở paint variable, không hard-code hex trong node.

## 2. Typography

Dùng 8 text style của kit: `Heading 1/2/3`, `Headline`, `Subhead`, `Body`, `Caption 1`, `Caption 2`.
Kit thiếu 6 cặp weight mà thiết kế cần, đã bổ sung cùng thang (DM Sans):

| Style | Size / Line | Weight | Dùng cho |
|---|---|---|---|
| `CB/Title` | 20 / 28 | 700 | tiêu đề màn, tên quán hero |
| `CB/Item` | 14 / 20 | 500 | tên món, label list, label button |
| `CB/Price` | 14 / 20 | 700 | giá, tổng tiền |
| `CB/Caption` | 12 / 18 | 400 | phụ chú, thời gian, "Xem tất cả" |
| `CB/Badge` | 12 / 16 | 700 | badge / pill |
| `CB/Address` | 16 / 24 | 700 | địa chỉ giao |

Không dùng cỡ ngoài thang (bản v1 có label tab bar 10px). Mọi TEXT node phải gắn style, không set font/size trực tiếp.

## 3. Shape & Spacing

- Radius: `8` badge · `15` card/button/chip/thumb · `20` hero/media lớn · `30` sheet · `100` pill & home indicator.
- Lề nội dung: **24px** (content 327 trên 375). Bottom bar và tab bar full-bleed.
- Chiều cao control: button **44**, chip **34**, tab bar **88** (home indicator 134×5 nằm trong bar), bottom bar 88.
- Khoảng cách: 8 / 12 / 16 / 24 / 32.

## 4. Component

**Tái sử dụng từ kit:** `Bars/Status Bar/iPhone/Light`, `Input` (search), `Card/Horizontal`, `Button` (Primary), toàn bộ `Icon/*`.
**Bổ sung (frame `CampusBite · Components`):**

| Component | Kích thước | Ghi chú |
|---|---|---|
| `CB/Chip/Active` · `CB/Chip/Default` | hug width × 34 | auto-layout, padding 16, r15 |
| `CB/Badge` | hug × 26 | r8; override fill + label để dùng làm pill (sky/pink) |
| `CB/Home Indicator` | 134 × 5 | r100, primary @20% |
| `CB/Tab Bar` | 375 × 88 | `Tab Bar/v1` + icon kit + label `Caption 2` + home indicator bên trong |
| `CB/Shop Row` | 327 × 96 | media slot 72×72 + name/sub/price/rating |
| `CB/Cart Row` | 327 × 84 | thumb 56 + name/price + stepper |
| `CB/Summary Row` | 327 × 18 | label + value cho tổng kết đơn |
| `CB/Timeline Step/Done` | ~235 × 40 | marker 24 (check-circle kit) + label `CB/Item` + time `CB/Caption` |
| `CB/Timeline Step/Current` | ~255 × 40 | ring 22 `brand/pink` + dot 12 + label `CB/Price` (đậm) |
| `CB/Timeline Step/Pending` | ~251 × 39 | dot 14 @20% + label `Body` + time `text/disabled` |
| `CB/Menu Card` | 327 × 120 | thumb 80×80 + tên món (`CB/Item` + shield kit) / mô tả (`CB/Caption`) / giá (`CB/Price`) · nhóm món |

**Luật dùng**

1. Khối nào đã có component thì phải là instance, không vẽ lại rect + text.
2. Nội dung thay bằng override trên instance (`text`, `fillColor`), không detach.
3. Ảnh nội dung (thumbnail, cover) đặt **trên** media slot của component, không đưa vào trong component. Media slot: `72×72` (Shop Row), `80×80` (Menu Card), `56×56` (Cart Row) — tất cả giữ radius 15.
4. Ảnh phải nằm **ngay trên card của nó nhưng dưới tab bar** (tab bar là lớp nổi, nội dung cuộn chìm bên dưới). Đặt nhầm thứ tự lớp thì ảnh sẽ đè lên tab bar.

## Thuật ngữ và định dạng

Nhãn trạng thái, thanh toán lấy từ `mobile/src/shared/orderTerms.ts`, tiền và ngày giờ lấy từ `mobile/src/shared/format.ts`. Hai vai trò dùng chung.

| Trạng thái đơn | Hiển thị |
|---|---|
| `PENDING` | Chờ quán nhận |
| `PREPARING` | Đang chuẩn bị |
| `DELIVERING` | Đang giao |
| `ARRIVED` | Đã tới điểm nhận |
| `COMPLETED` | Hoàn tất |
| `REJECTED` | Quán từ chối |
| `CANCELLED` | Đã hủy |

| Thanh toán | Hiển thị |
|---|---|
| `COD` | Tiền mặt |
| `QR` | Chuyển khoản QR |
| `UNPAID` | Chưa thanh toán |
| `REPORTED` | Đang kiểm tra thanh toán |
| `PAID` | Đã thanh toán |
| Quán đối chiếu khoản QR | Kiểm tra tiền · Chưa nhận được tiền |

- Viết "hủy", "xóa", "khóa", không viết "huỷ", "xoá", "khoá".
- Gọi điện: "Gọi quán", "Gọi khách". Rời tài khoản: "Đăng xuất".
- Mã đơn: trên màn hình ghi `#CB7K3M9Q`, nội dung chuyển khoản ghi `CB7K3M9Q`. Chỉ đơn hoàn tất gọi là "Biên lai".
- Tiền: `54.000đ`, liền chữ `đ`.
- Giờ: `23:38` nếu trong ngày, `23:38, 22/12/2026` nếu khác ngày.
- Hộp thoại: dùng `confirmAction`, `notify` hoặc `DialogSheet`, không gọi `Alert` của hệ điều hành. Nút đóng nằm cuối.

## 5. Kiểm chứng

- 4 màn (Trang chủ → Chi tiết quán → Giỏ hàng → Theo dõi đơn) đã export lại, không lệch layout.
- 100% text node gắn text style; fill của màn/component/icon gắn color variable.
- Contrast đạt AA cho toàn bộ cặp chữ/nền đang dùng.
- Ảnh thật thay block màu: 3 thumb màn 01, 2 thumb món 02, 2 thumb giỏ 03; hero 01 + cover 02 dùng ảnh quán. Chữ trên hero chuyển sang `text/on-brand` trên scrim gradient `#425B9A` (100% → 92% ở đáy); nút back/heart trên cover đặt trên đĩa trắng 40×40, icon giữ `text/primary`.

## 6. Ảnh

- Nguồn: sinh bằng model, lưu PNG ở `assets/food/` (`comtam`, `bunbo`, `trasua`, `comtam-dacbiet`, `quan-comtam`).
- Bản nhúng vào Figma nhỏ hơn bản gốc: thumb `128×128`, hero `654×340`, cover `640×410`; hero/cover dùng JPEG vì hạn mức nhúng của bridge là **64 KB/lần** (PNG 654×340 sẽ ~400 KB và bị từ chối).
- Compress / nguồn ảnh phải giữ đúng tỉ lệ khung (72², 80², 56², 327×170, 375×240) để `scaleMode = FILL` không cắt mất chủ thể.
- Map màn 04: tile tĩnh Yandex z15 quanh Làng Đại học (10.8780 / 106.8060), giảm bão hoà 45% + phủ 7% kem cho khớp palette (`assets/map/map-comtam.png`). Route là vector thật lấy từ OSRM — đoạn 800 m cuối từ vị trí tài xế tới quán — vẽ nét `brand/primary` 3.5 trên viền trắng 7; pin đầu trắng viền navy, pin đích `brand/pink` viền trắng (`assets/map/route-comtam.svg`). Đổi địa điểm thì phải lấy lại cả ảnh map lẫn toạ độ route, vì pin/route tính từ cùng một khung Mercator.

## 7. Việc còn lại

- Hero `01` / cover `02` giờ dùng ảnh quán thật; khi thay ảnh khác phải giữ scrim gradient của hero và cặp đĩa trắng 40×40 của cover, nếu không chữ/icon sẽ mất tương phản.
- Chưa có dark mode / mode thứ 2 trong collection.
- Các khối one-off chưa component hoá (cố ý): hero quán, map + route + pin màn 04, card ETA — mỗi khối chỉ dùng 1 lần, chờ tái sử dụng thật rồi mới đóng gói.
