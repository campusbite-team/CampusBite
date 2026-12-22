# Triển khai API tích hợp · #31

Dùng một dịch vụ NestJS và một PostgreSQL 16 tách biệt. Chỉ dùng dữ liệu giả trên bản tích hợp. Không dùng DB của CI, database trên laptop, URL landing page hoặc tunnel làm địa chỉ API.

## Kết nối HTTPS

1. Kiểm tra [CI của nhánh #31](https://github.com/campusbite-team/CampusBite/actions/workflows/ci.yml?query=branch%3Aci%2F31-backend-deploy). Đối chiếu SHA của lần chạy thành công với commit dự định triển khai.
2. Trong workspace Render của nhóm, tạo [Blueprint](https://render.com/docs/infrastructure-as-code) từ repo này. Chọn nhánh `ci/31-backend-deploy`, đặt **Blueprint Path** là `backend/render.yaml`. Xem trước kế hoạch và kiểm tra đúng hai tài nguyên mới ở Singapore, cả hai gói Free. Dừng nếu có phí hoặc xung đột tên với tài nguyên có sẵn.
3. Blueprint dùng [Dockerfile backend](../Dockerfile) với build context ở gốc repo. [Cấu hình Render](../render.yaml) liên kết DB nội bộ, chặn truy cập PostgreSQL từ Internet và khai báo `autoDeployTrigger: checksPass`. Khi #31 và các PR phụ thuộc đã vào `main`, chuyển nhánh đồng bộ Blueprint và kiểm tra nhánh được liên kết của web service cũng là `main`. Đối chiếu commit sau mỗi lần triển khai.
4. Lấy URL HTTPS thực tế từ trang dịch vụ. [Render quản lý TLS](https://render.com/docs/tls). Đặt `EXPO_PUBLIC_API_URL` trong `mobile/.env` bằng URL đầy đủ đến `/api/v1` rồi khởi động lại Metro. Chỉ chia sẻ URL và SHA với nhóm. Không đặt secret trong Expo, PR, log, tệp theo dõi bởi Git hay ảnh chụp.

**Giới hạn tích hợp** theo [Render Free](https://render.com/docs/free) gồm web ngủ sau 15 phút không có truy cập và DB miễn phí hết hạn sau 30 ngày. Đợi dịch vụ thức trước khi chạy kiểm thử. Trước khi DB hết hạn, chủ workspace cần chuẩn bị bản sao và chuyển sang PostgreSQL lưu lâu dài nếu tiếp tục sử dụng. API dùng DB ngoài container nên khởi động lại hoặc thay image không làm mất dữ liệu.

## Cấu hình và tài khoản thử

| Biến                                      | Cách cấp                                                                                                                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                            | Chuỗi kết nối trực tiếp PostgreSQL có quyền chạy Prisma Migrate. Blueprint dùng `fromDatabase`. Với DB ngoài mạng nội bộ, dùng kết nối TLS do nhà cung cấp hướng dẫn. |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Hai khóa ngẫu nhiên khác nhau, mỗi khóa ít nhất 32 byte. Giữ ổn định qua các lần deploy.                                                                              |
| `APP_REVISION`                            | SHA Git đầy đủ 40 ký tự hex. Khi build trên Render dùng [`RENDER_GIT_COMMIT`](https://render.com/docs/environment-variables).                                         |
| `PORT`                                    | Render cấp lúc chạy. Docker mặc định 3000. Giữ host `0.0.0.0`.                                                                                                        |
| `CAMPUSBITE_DEMO`                         | Chỉ đặt `true` trên DB tích hợp riêng để chạy seed và khởi tạo hai tài khoản. Mặc định tắt.                                                                           |
| `STUDENT1_PASSWORD`, `SHOP1_PASSWORD`     | Hai mật khẩu thử ngẫu nhiên khác nhau, 16–128 ký tự, khác hai khóa JWT. Blueprint sinh riêng từng giá trị.                                                            |

Người phụ trách workspace lấy riêng mật khẩu thử của `student1@example.invalid` và `shop1@example.invalid` từ kho biến môi trường của dịch vụ, chuyển đúng vai trò qua kênh chia sẻ mật khẩu riêng có hạn dùng. Không cấp quyền xem toàn bộ biến môi trường cho người thử. Seed chỉ thêm dữ liệu còn thiếu. Tài khoản đã có mật khẩu sẽ giữ nguyên hash cũ, nên đổi biến môi trường không đổi mật khẩu đã lưu. Tắt chế độ demo sau khởi tạo nếu không cần seed nữa. Việc này không thu hồi các tài khoản hoặc phiên đã tạo.

## Vòng đời bản phát hành

- Để build image trên một máy khác, dùng checkout sạch ở gốc repo và chạy `docker build -f backend/Dockerfile --build-arg APP_REVISION=$(git rev-parse HEAD) -t campusbite-api .`. Chỉ truyền SHA lúc build. Cấp các biến còn lại khi chạy qua kho secret của nền tảng.
- Image chạy bằng user `node`. `deploy/start.mjs` kiểm tra cấu hình, chạy `prisma migrate deploy`, khởi tạo dữ liệu nếu đã bật demo rồi mới mở cổng HTTP. Migration lỗi làm tiến trình thoát. Log chỉ ghi bước lỗi, không in kết nối DB. Không dùng `migrate reset` hoặc `db push`.
- `GET /api/v1/health` không cần đăng nhập. Đáp ứng 200 với `{"status":"ok"}` khi đọc được bảng đơn, 503 `NOT_READY` nếu DB lỗi hoặc quá hạn. Dùng `curl -i "$API_ORIGIN/api/v1/health"` để kiểm tra header `X-CampusBite-Commit` và so với SHA đã chọn. Giá trị `local` chỉ dùng khi chạy dev ngoài image.
- Khi bản mới không ổn, dừng triển khai tự động và chọn bản thành công gần nhất trong [Deploys → Rollback](https://render.com/docs/rollbacks). Kiểm tra tính tương thích với schema hiện tại trước khi quay lại. Rollback image không đảo migration. Sao lưu trước migration phá tương thích, ưu tiên thay đổi schema tương thích ngược. Khi cần phục hồi, khôi phục bản sao sang DB khác, xác minh và đổi kết nối có kiểm soát. Kiểm tra health, SHA, đăng nhập và đọc lại đơn trước khi bật lại deploy tự động.

## Kiểm tra sau khi triển khai

Từ mạng ngoài, dùng máy có Node như ở [README API](../README.md). Lưu các biến sau trong `backend/.env.release.local` trên máy kiểm thử. Tệp được Git bỏ qua. Không dùng mật khẩu của DB hoặc khóa JWT.

```dotenv
API_ORIGIN=https://<host-thực-tế>
EXPECTED_COMMIT=<SHA-40-ký-tự>
STUDENT1_PASSWORD=<mật-khẩu-thử-của-sinh-viên>
SHOP1_PASSWORD=<mật-khẩu-thử-của-quán>
```

1. Đặt URL gốc không có dấu gạch cuối, đường dẫn hay query. Xác minh tên miền đúng trước khi điền mật khẩu. Đợi health trả 200. Bảo đảm quán thử đang mở và có món còn hàng. Tránh thay đổi thực đơn trong lúc kiểm tra.
2. Từ thư mục gốc chạy `pnpm --dir backend test:https place` đúng một lần. Lệnh kiểm tra HTTPS, SHA, đăng nhập hai vai, báo giá, tạo **một đơn COD thật trên DB tích hợp**, xử lý đủ năm mốc, đọc lại biên lai hai phía và đăng xuất. Đơn được tính vào doanh thu thử. Tệp `backend/.release-check.local.json` chỉ lưu định danh, SHA và mã băm để đối chiếu.
3. Chọn **Restart service** cho đúng web service, ghi nhận sự kiện restart trên dashboard và chờ health cùng SHA. Chạy `pnpm --dir backend test:https verify` trên máy kiểm thử ban đầu. Lệnh đăng nhập lại, chỉ đọc đơn cũ, đối chiếu cả lịch sử, tổng, thanh toán và thực đơn, rồi xóa tệp đối chiếu khi đạt.
4. Ghi ngày giờ, URL, SHA, link CI, bằng chứng restart, kết quả hai lệnh và sai lệch vào PR. Chỉ đính kèm các dòng PASS đã lọc. Xóa tệp chứa mật khẩu trên máy kiểm thử khi xong.

## Kiểm thử bản Docker trong CI

Từ root chạy `pnpm --dir backend test:container` với Docker Compose v2. Mỗi lần chạy có tên project và mật khẩu ngẫu nhiên, DB không mở cổng ra ngoài, API chỉ bind loopback trên một cổng trống. Công cụ khởi tạo schema trống, kiểm tra hai vai, dừng riêng DB thử để kiểm tra 503 rồi bật DB, khởi động lại API và so khớp dữ liệu. Cuối lượt chạy, công cụ dọn project thử. Lượt thử này không chứng minh DNS và HTTPS công khai hoạt động.
