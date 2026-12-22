# API trên VPS

API: <https://api.campusbite.thoint.site/api/v1> · Swagger: <https://api.campusbite.thoint.site/docs>

Merge vào `main` và CI đạt thì [`cd.yml`](../../../.github/workflows/cd.yml) build image, đẩy lên [Docker Hub](https://hub.docker.com/r/thoinguyenhuu/campusbite-api) (secret `DOCKERHUB_TOKEN`) rồi gọi `deploy.sh` trên VPS. Script sao lưu DB, chạy bản mới (migration chạy lúc khởi động) và kiểm tra health. Nếu lỗi, script chạy lại image trước. Migration không tự đảo ngược.

- Deploy bị bỏ qua khi image không đổi, nên `X-CampusBite-Commit` có thể cũ hơn commit mới nhất trên `main`.
- VPS dùng chung với app khác. Mọi thứ của CampusBite nằm ở `/opt/campusbite` và site nginx `campusbite`.
- `/opt/campusbite/.env` chứa mật khẩu DB, khóa JWT và mật khẩu hai tài khoản thử `student1@example.invalid`, `shop1@example.invalid`. Tệp chỉ nằm trên VPS.
- Khóa `DEPLOY_SSH_KEY` trong GitHub Secrets chỉ chạy được `deploy.sh`, và script chỉ nhận commit đã nằm trên `main`.
- CD không cập nhật `compose.yaml`, `nginx.conf`, `backup.sh` và `deploy.sh`. Sửa các tệp này thì phải chép tay lên VPS.
- Quay về bản khác: `ssh` vào VPS rồi chạy `/opt/campusbite/deploy.sh <SHA trên main> </dev/null` với image còn trên máy, hoặc chạy lại lượt "Deploy API" cũ trên GitHub.
- Bản sao lưu nằm ở `/opt/campusbite/backups`, giữ 7 ngày, trên cùng ổ đĩa với DB nên không cứu được khi hỏng VPS.
