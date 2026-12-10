#!/usr/bin/env bash
# Deploy the foodie API image of this commit to the production host. Run it on the workstation, from a clean
# checkout. A person runs it, or an agent when the user asks for it in the session.
#
# Usage: deploy/deploy.sh [--dry-run] [--rollback]
#   (none)      build foodie-api:<HEAD>, load it on the host, dump the database, start it, check it, then put
#               foodie.caddy in place and reload Caddy; a failed check starts the previous image again
#   --rollback  start the previous image again
#   --dry-run   print the steps and touch nothing
#
# Environment (defaults in brackets):
#   DEPLOY_HOST     ssh name of the production host, an alias in ~/.ssh/config  [required]
#   DEPLOY_DIR      directory of the stack on the host                          [/opt/foodie]
#   ENV_FILE        environment file on the host (RUNBOOK.md)                   [/etc/foodie/prod.env]
#   BACKUP_DIR      dumps on the host                                           [/var/backups/foodie]
#   CADDY_FILE      foodie.caddy on the host, imported by the server Caddyfile  [/etc/caddy/foodie/foodie.caddy]
#   CADDY_CONTAINER the server Caddy                                            [pwa-server-caddy-1]
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

usage() { echo "usage: deploy/deploy.sh [--dry-run] [--rollback]" >&2; exit 2; }
dry=false
mode=deploy
for arg in "$@"; do
  case "$arg" in
    --dry-run) dry=true ;;
    --rollback) mode=rollback ;;
    *) usage ;;
  esac
done

host="${DEPLOY_HOST:-}"
dir="${DEPLOY_DIR:-/opt/foodie}"
env_file="${ENV_FILE:-/etc/foodie/prod.env}"
backup_dir="${BACKUP_DIR:-/var/backups/foodie}"
caddy_file="${CADDY_FILE:-/etc/caddy/foodie/foodie.caddy}"
caddy_container="${CADDY_CONTAINER:-pwa-server-caddy-1}"
image="foodie-api:$(git rev-parse HEAD)"
files=(deploy/compose.prod.yml deploy/caddy/foodie.caddy)
# The same Postgres image as the db of pwa-server, so pg_dump matches the server version.
pg_image="postgres:17-alpine@sha256:cdef2be34fbbd163d0d633177c02d228c6c47937b95fdffe1eefb91914dfd47f"
compose="docker compose -f deploy/compose.prod.yml"

if $dry; then
  where="${host:-<DEPLOY_HOST>}"
  if [ "$mode" = deploy ]; then
    echo "image: $image (docker build -f server/Dockerfile .), loaded on $where with docker save | ssh docker load"
    echo "files: ${files[*]} to $where:$dir"
    echo "backup: pg_dump of foodie as foodie_owner (DATABASE_OWNER_URL of $env_file) into $backup_dir"
    echo "start: API_IMAGE=$image $compose up -d --no-build --wait"
    echo "health: the container check, then GET /v1/meta inside foodie-prod-api-1 answers googleClientId"
    echo "caddy: deploy/caddy/foodie.caddy copied in place to $caddy_file, then caddy reload in $caddy_container"
    echo "rollback: on a failed check, API_IMAGE=<$dir/.previous-image> $compose up -d --no-build --wait api;"
    echo "  the data stays: migrations run forward only. To undo one, pg_restore the dump above."
  else
    echo "rollback: API_IMAGE=<$dir/.previous-image> $compose up -d --no-build --wait api on $where"
  fi
  [ -z "$(git status --porcelain)" ] || echo "warning: the checkout is not clean; a real run refuses it"
  exit 0
fi

[ -n "$host" ] || { echo "deploy: set DEPLOY_HOST to the ssh name of the production host" >&2; exit 1; }

# The remote steps read their values from the environment, so no value needs quoting inside the script.
remote() {
  ssh "$host" "DIR='$dir' ENV_FILE='$env_file' BACKUP_DIR='$backup_dir' IMAGE='$image' PG_IMAGE='$pg_image' \
CADDY_FILE='$caddy_file' CADDY_CONTAINER='$caddy_container' bash -s -- $1" <<'REMOTE'
set -euo pipefail
cd "$DIR"
compose() { docker compose -f deploy/compose.prod.yml "$@"; }
rollback() {
  [ -s .previous-image ] || { echo "deploy: no previous image to start" >&2; return 1; }
  API_IMAGE="$(cat .previous-image)" compose up -d --no-build --wait api
  echo "deploy: started $(cat .previous-image) again"
}
check() {
  for _ in 1 2 3 4 5; do
    docker exec foodie-prod-api-1 wget -q -O - http://localhost:8080/v1/meta | grep -q '"googleClientId"' && return 0
    sleep 3
  done
  return 1
}
backup() {
  mkdir -p "$BACKUP_DIR"
  local dump
  dump="$BACKUP_DIR/foodie-$(date -u +%Y%m%dT%H%M%SZ).dump"
  # shortcut: reads an unquoted KEY=value line only; quote-aware parsing if the env file ever quotes it.
  DATABASE_OWNER_URL="$(sed -n 's/^DATABASE_OWNER_URL=//p' "$ENV_FILE")"
  [ -n "$DATABASE_OWNER_URL" ] || { echo "deploy: DATABASE_OWNER_URL is not in $ENV_FILE" >&2; return 1; }
  export DATABASE_OWNER_URL
  # A temporary name first, so a failed run never leaves a dump that looks complete.
  if ! docker run --rm --network db -e DATABASE_OWNER_URL "$PG_IMAGE" \
      sh -c 'pg_dump --format=custom --no-owner -d "$DATABASE_OWNER_URL"' > "$dump.partial" || [ ! -s "$dump.partial" ]; then
    rm -f -- "$dump.partial"
    echo "deploy: pg_dump of foodie failed" >&2
    return 1
  fi
  mv -- "$dump.partial" "$dump"
  echo "deploy: dumped foodie to $dump"
}
case "$1" in
  rollback) rollback ;;
  deploy)
    # Only a healthy image is a rollback target: a failed deploy leaves its unhealthy container running.
    current="$(docker inspect -f '{{if eq .State.Health.Status "healthy"}}{{.Config.Image}}{{end}}' foodie-prod-api-1 2>/dev/null || true)"
    if [ -n "$current" ] && [ "$current" != "$IMAGE" ]; then echo "$current" > .previous-image; fi
    # No dump, no deploy. The first deploy dumps the empty database that create-app.sh made.
    backup
    if API_IMAGE="$IMAGE" compose up -d --no-build --wait && check; then
      echo "deploy: $IMAGE runs, /v1/meta answers"
    else
      echo "deploy: $IMAGE failed its check" >&2
      rollback || true
      exit 1
    fi
    # The Caddyfile mounts this file: a copy in place keeps its inode, so the container sees the new content.
    cat deploy/caddy/foodie.caddy > "$CADDY_FILE"
    docker exec "$CADDY_CONTAINER" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
    echo "deploy: $CADDY_FILE in place, Caddy reloaded" ;;
esac
REMOTE
}

if [ "$mode" = rollback ]; then
  remote rollback
  exit 0
fi

[ -z "$(git status --porcelain)" ] || { echo "deploy: the checkout is not clean; commit or stash first" >&2; exit 1; }
docker build -t "$image" -f server/Dockerfile .
tar -cf - "${files[@]}" | ssh "$host" "mkdir -p '$dir' && tar -xf - -C '$dir'"
docker save "$image" | gzip | ssh "$host" "gunzip | docker load"
remote deploy
