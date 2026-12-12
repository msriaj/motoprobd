#!/bin/sh
# Nightly database backup (cron). Keeps 14 days.
set -e
mkdir -p /opt/motopro/backups
docker exec motopro-db pg_dump -U motopro motopro | gzip > /opt/motopro/backups/motopro-$(date +%F).sql.gz
find /opt/motopro/backups -name 'motopro-*.sql.gz' -mtime +14 -delete
