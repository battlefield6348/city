#!/bin/sh
# 每日備份：資料庫（pg_dump 自訂格式）+ 附件目錄打包，超過 BACKUP_KEEP_DAYS 天的刪掉。
# 由 backup 容器的 crond 呼叫；手動跑：docker compose -f deploy/docker-compose.yml exec backup sh -c '. /tmp/backup-env && sh /backup.sh'
set -eu

out=/backups
ts=$(date +%Y%m%d-%H%M%S)
keep=${BACKUP_KEEP_DAYS:-30}

echo "[backup] $ts 開始"
# 先寫暫存檔，成功才改名：中途失敗不會留下看起來完整的壞檔
pg_dump -Fc --no-owner -d "$DATABASE_URL" -f "$out/.db-$ts.dump.tmp"
mv "$out/.db-$ts.dump.tmp" "$out/db-$ts.dump"
tar -czf "$out/.attachments-$ts.tar.gz.tmp" -C /data attachments
mv "$out/.attachments-$ts.tar.gz.tmp" "$out/attachments-$ts.tar.gz"

find "$out" -maxdepth 1 \( -name 'db-*.dump' -o -name 'attachments-*.tar.gz' \) -mtime +"$keep" -print -delete
echo "[backup] 完成：db-$ts.dump、attachments-$ts.tar.gz"
