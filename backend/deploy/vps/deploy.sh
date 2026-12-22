#!/bin/bash
# Lệnh duy nhất mà khóa SSH của GitHub Actions được chạy. Nhận SHA, đọc token GHCR từ stdin.
set -euo pipefail
umask 077
repo=campusbite-team/CampusBite
image=ghcr.io/campusbite-team/campusbite-api
cd /opt/campusbite

sha=${SSH_ORIGINAL_COMMAND:-${1:-}}
[[ $sha =~ ^[0-9a-f]{40}$ ]] || { echo 'Cần đúng một SHA 40 ký tự.' >&2; exit 2; }
exec 9>.deploy.lock
flock -w 300 9

# Chỉ nhận commit đã nằm trên main.
state=$(curl -fs --max-time 20 "https://api.github.com/repos/$repo/compare/main...$sha" |
  grep -m1 -oE '^  "status": "[a-z]+"' | cut -d'"' -f4) || true
[[ $state == identical || $state == behind ]] || { echo 'Commit không nằm trên main.' >&2; exit 3; }

if ! docker image inspect "$image:$sha" >/dev/null 2>&1; then
  DOCKER_CONFIG=$(mktemp -d)
  export DOCKER_CONFIG
  trap 'rm -rf "$DOCKER_CONFIG"' EXIT
  docker login ghcr.io -u github-actions --password-stdin >/dev/null 2>&1
  docker pull -q "$image:$sha"
fi

previous=$(sed -n 's/^APP_REVISION=//p' .env)
start() {
  sed -i "s/^APP_REVISION=.*/APP_REVISION=$1/" .env
  docker compose up -d api </dev/null >/dev/null 2>&1 || true
  for _ in $(seq 60); do
    if curl -fsS --max-time 4 -D - -o /dev/null http://127.0.0.1:3100/api/v1/health 2>/dev/null |
      grep -i "^x-campusbite-commit: $1" >/dev/null; then return 0; fi
    sleep 1
  done
  return 1
}

./backup.sh </dev/null
if ! start "$sha"; then
  echo "Bản $sha không chạy được, quay về $previous." >&2
  start "$previous" && echo 'Đã quay về bản cũ.' >&2 || echo 'Bản cũ cũng không chạy, cần kiểm tra tay.' >&2
  exit 1
fi
echo "Đang chạy $sha"

# Giữ bản hiện tại và bản trước; chỉ xóa image của CampusBite.
docker images "$image" --format '{{.Tag}}' | { grep -vxE "$sha|$previous" || true; } |
  while read -r tag; do docker rmi "$image:$tag" >/dev/null || true; done
