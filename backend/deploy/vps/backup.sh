#!/bin/sh
# Sao lưu DB CampusBite mỗi ngày và trước mỗi lần deploy, giữ 7 ngày. Khôi phục: pg_restore vào một DB khác rồi mới đổi kết nối.
set -eu
umask 077
dir=/opt/campusbite/backups
mkdir -p "$dir"
file="$dir/campusbite-$(date +%F-%H%M%S).dump"
docker exec campusbite-db-1 pg_dump -U campusbite -Fc campusbite > "$file.tmp"
mv "$file.tmp" "$file"
find "$dir" -name 'campusbite-*.dump' -mtime +7 -delete
