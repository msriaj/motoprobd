#!/bin/sh
# Nightly database backup (cron). Keeps 14 days.
set -e
mkdir -p /opt/motopro/backups
docker exec motopro-db pg_dump -U motopro motopro | gzip > /opt/motopro/backups/motopro-$(date +%F).sql.gz
docker run --rm -v deploy_uploads:/u -v /opt/motopro/backups:/b alpine tar czf /b/uploads-$(date +%F).tar.gz -C /u . 2>/dev/null || true
find /opt/motopro/backups -name 'uploads-*.tar.gz' -mtime +14 -delete
find /opt/motopro/backups -name 'motopro-*.sql.gz' -mtime +14 -delete
