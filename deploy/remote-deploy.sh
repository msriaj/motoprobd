#!/bin/sh
# Forced command for the CI deploy key (see ~/.ssh/authorized_keys on the server).
# Reads a gzipped `docker save` image from stdin, loads it and restarts only the app container.
# Migrations run automatically when the app container starts.
set -e
cd /opt/motopro
gunzip | docker load
docker compose -f deploy/docker-compose.yml --env-file .env.production up -d --no-build app
docker image prune -f >/dev/null
echo "deployed $(date -Is)"
