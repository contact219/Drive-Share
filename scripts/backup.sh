#!/usr/bin/env bash
# Nightly backup for the Rush production server.
#
#   - Postgres database (pg_dump custom format, restorable with pg_restore)
#   - uploaded files (car photos, ID documents, trip photos)
#   - .env and the legacy JSON settings files
#
# Keeps 14 days by default. Install with:
#   chmod +x /opt/driveshare/scripts/backup.sh
#   echo '30 3 * * * root /opt/driveshare/scripts/backup.sh >> /var/log/rush-backup.log 2>&1' > /etc/cron.d/rush-backup
#
# Restore the database:   pg_restore --clean --if-exists -d "$DATABASE_URL" /opt/backups/nightly/<stamp>/db.dump
# Restore uploads:        tar -xzf /opt/backups/nightly/<stamp>/uploads.tar.gz -C /opt/driveshare

set -euo pipefail

APP_DIR="${APP_DIR:-/opt/driveshare}"
BACKUP_ROOT="${BACKUP_ROOT:-/opt/backups/nightly}"
KEEP_DAYS="${KEEP_DAYS:-14}"

stamp="$(date +%Y%m%d-%H%M%S)"
dest="$BACKUP_ROOT/$stamp"
mkdir -p "$dest"
chmod 700 "$BACKUP_ROOT" "$dest"

cd "$APP_DIR"
set -a
# shellcheck disable=SC1091
. ./.env
set +a

echo "[$(date -Is)] backing up to $dest"
pg_dump "$DATABASE_URL" -Fc -f "$dest/db.dump"
if [ -d uploads ]; then
  tar -czf "$dest/uploads.tar.gz" uploads
fi
for f in .env platform-config.json audit-log.json manual-payments.json; do
  [ -f "$f" ] && cp -a "$f" "$dest/"
done
chmod 600 "$dest"/* "$dest"/.env 2>/dev/null || true

# Fail loudly if the dump is empty.
if [ ! -s "$dest/db.dump" ]; then
  echo "[$(date -Is)] ERROR: database dump is empty" >&2
  exit 1
fi

# Drop backups older than KEEP_DAYS (only folders named like our stamps).
find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -name '20[0-9][0-9][0-9][0-9][0-9][0-9]-[0-9]*' -mtime +"$KEEP_DAYS" -print -exec rm -r {} +

echo "[$(date -Is)] done: $(du -sh "$dest" | cut -f1)"
