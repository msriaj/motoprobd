#!/bin/sh
# Ship the current code to the server and rebuild. Usage: deploy/deploy.sh [host]
# The server keeps its own .env.production and backups/ (never overwritten).
set -e
HOST=${1:-root@64.176.85.200}
cd "$(dirname "$0")/.."
rsync -az --delete \
  --exclude node_modules --exclude .next --exclude .next-prod --exclude .git --exclude '.env' \
  --exclude .env.production --exclude backups --exclude .claude --exclude tsconfig.tsbuildinfo \
  ./ "$HOST:/opt/motopro/"
ssh "$HOST" 'cd /opt/motopro && docker compose -f deploy/docker-compose.yml --env-file .env.production up -d --build && docker image prune -f >/dev/null'
echo "Deployed to $HOST"
