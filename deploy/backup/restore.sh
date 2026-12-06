#!/usr/bin/env bash
# Host-side restore helper. Deployed by CI to <deploy dir>/backup/restore.sh.
#
#   ./backup/restore.sh SNAPSHOT [kstn-backup restore options]
#
# Examples:
#   ./backup/restore.sh scheduled/20261206-020000            # full restore
#   ./backup/restore.sh pre-deploy/latest --mongo             # DB rollback
#   ./backup/restore.sh scheduled/latest --target-db kstn_inspect   # inspect only
#
# Live restores stop the backend/frontend slots (writes during a restore would
# be lost or mixed), restore through the 'backup-restore' service and then
# start the previously active slot again. --target-db restores run online.
set -Eeuo pipefail

cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.."
COMPOSE=(docker compose -f docker-compose.prod.yml)

if (($# < 1)) || [[ "$1" == -* ]]; then
  sed -n '2,15p' "$0"
  exit 64
fi
SNAPSHOT="$1"
shift

LIVE=true
EXPLICIT_COMPONENT=false
RESTORES_MONGO=false
for arg in "$@"; do
  case "$arg" in
    --target-db) LIVE=false ;;
    --mongo) EXPLICIT_COMPONENT=true; RESTORES_MONGO=true ;;
    --minio | --uploads) EXPLICIT_COMPONENT=true ;;
  esac
done
if ! $EXPLICIT_COMPONENT; then RESTORES_MONGO=true; fi

run_restore() { "${COMPOSE[@]}" --profile restore run --rm -T backup-restore "$@"; }

echo "==> Verifying snapshot $SNAPSHOT"
run_restore verify "$SNAPSHOT"

if ! $LIVE; then
  run_restore restore "$SNAPSHOT" --yes --skip-verify "$@"
  exit 0
fi

ACTIVE_SLOT="$(tr -d '[:space:]' <.active_slot 2>/dev/null || true)"
ACTIVE_SLOT="${ACTIVE_SLOT:-blue}"

cat <<EOF

!!! LIVE RESTORE !!!
Snapshot : $SNAPSHOT
Options  : ${*:-(all components in the snapshot)}
The application will be DOWN during the restore (backend/frontend stopped).
A safety backup of the current data is taken first (kind: pre-restore).

EOF
read -r -p "Type the snapshot reference again to confirm: " CONFIRM
if [[ "$CONFIRM" != "$SNAPSHOT" ]]; then
  echo "Confirmation mismatch; aborted."
  exit 1
fi

start_active_slot() {
  echo "==> Starting backend-$ACTIVE_SLOT and frontend-$ACTIVE_SLOT"
  "${COMPOSE[@]}" up -d "backend-$ACTIVE_SLOT" "frontend-$ACTIVE_SLOT"
  # Containers may get new IPs after a restart; make the proxy re-resolve them.
  sleep 5
  docker exec kstn-proxy nginx -s reload || echo "WARN: could not reload kstn-proxy"
}
trap start_active_slot EXIT

echo "==> Stopping application slots"
"${COMPOSE[@]}" stop backend-blue backend-green frontend-blue frontend-green

echo "==> Restoring"
run_restore restore "$SNAPSHOT" --yes --skip-verify "$@"
if $RESTORES_MONGO; then
  echo "==> Flushing Redis cache after MongoDB restore"
  docker exec kstn-redis redis-cli FLUSHDB || echo "WARN: could not flush kstn-redis"
fi
echo "==> Restore finished"
