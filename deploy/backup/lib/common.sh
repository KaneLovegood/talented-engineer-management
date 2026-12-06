# shellcheck shell=bash
# Shared configuration, logging, state, locking and snapshot helpers.

readonly BACKUP_ROOT="${BACKUP_ROOT:-/backups}"
readonly BACKUP_STATE_DIR="$BACKUP_ROOT/.state"
readonly BACKUP_STAGING_DIR="$BACKUP_ROOT/.staging"
readonly BACKUP_LOCK_FILE="$BACKUP_ROOT/.lock"
readonly -a BACKUP_KINDS=(scheduled pre-deploy manual pre-restore)
readonly MANIFEST_FILE=manifest.txt
readonly CHECKSUM_FILE=checksums.sha256
readonly MONGO_ARCHIVE=mongo.archive.gz
readonly SNAPSHOT_NAME_RE='^[A-Za-z0-9_-]+$'

BACKUP_MONGODB_URI="${BACKUP_MONGODB_URI:-${MONGODB_URI:-}}"
BACKUP_MONGODB_DATABASE="${BACKUP_MONGODB_DATABASE:-${MONGODB_DATABASE:-}}"
BACKUP_INTERVAL_DAYS="${BACKUP_INTERVAL_DAYS:-30}"
BACKUP_HOUR="${BACKUP_HOUR:-2}"
BACKUP_SCHEDULED_KEEP="${BACKUP_SCHEDULED_KEEP:-0}"
BACKUP_PRE_DEPLOY_KEEP="${BACKUP_PRE_DEPLOY_KEEP:-10}"
BACKUP_MANUAL_KEEP="${BACKUP_MANUAL_KEEP:-0}"
BACKUP_PRE_RESTORE_KEEP="${BACKUP_PRE_RESTORE_KEEP:-0}"
BACKUP_PRE_DEPLOY_REQUIRED="${BACKUP_PRE_DEPLOY_REQUIRED:-true}"
BACKUP_PRE_DEPLOY_SCOPE="${BACKUP_PRE_DEPLOY_SCOPE:-mongo}"
BACKUP_MIN_FREE_MB="${BACKUP_MIN_FREE_MB:-2048}"
BACKUP_LOCK_WAIT_SECONDS="${BACKUP_LOCK_WAIT_SECONDS:-1800}"
BACKUP_NICE="${BACKUP_NICE:-10}"
BACKUP_MINIO_ENABLED="${BACKUP_MINIO_ENABLED:-true}"
BACKUP_UPLOADS_SOURCE="${BACKUP_UPLOADS_SOURCE:-/source/uploads}"
BACKUP_UPLOADS_RESTORE_TARGET="${BACKUP_UPLOADS_RESTORE_TARGET:-/restore/uploads}"
BACKUP_ENV_FILE_SOURCE="${BACKUP_ENV_FILE_SOURCE:-/source/deploy/.env}"

log() { printf '%s [kstn-backup] %s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$*" >&2; }
warn() { log "WARN: $*"; }
die() {
  log "ERROR: $*"
  exit 1
}

is_true() {
  case "${1,,}" in
    true | 1 | yes | on) return 0 ;;
    *) return 1 ;;
  esac
}

low_priority() { nice -n "$BACKUP_NICE" "$@"; }

require_uint() {
  [[ "$2" =~ ^[0-9]+$ ]] || die "$1 must be a non-negative integer (got '$2')"
}

validate_config() {
  local name
  for name in BACKUP_INTERVAL_DAYS BACKUP_HOUR BACKUP_SCHEDULED_KEEP BACKUP_PRE_DEPLOY_KEEP \
    BACKUP_MANUAL_KEEP BACKUP_PRE_RESTORE_KEEP BACKUP_MIN_FREE_MB BACKUP_LOCK_WAIT_SECONDS; do
    require_uint "$name" "${!name}"
    printf -v "$name" '%d' "$((10#${!name}))"
  done
  ((BACKUP_INTERVAL_DAYS >= 1)) || die "BACKUP_INTERVAL_DAYS must be >= 1"
  ((BACKUP_HOUR <= 23)) || die "BACKUP_HOUR must be between 0 and 23"
  case "$BACKUP_PRE_DEPLOY_SCOPE" in
    mongo | full) ;;
    *) die "BACKUP_PRE_DEPLOY_SCOPE must be 'mongo' or 'full'" ;;
  esac
}

validate_kind() {
  local kind
  for kind in "${BACKUP_KINDS[@]}"; do
    if [[ "$kind" == "$1" ]]; then return 0; fi
  done
  die "Unknown backup kind '$1' (expected: ${BACKUP_KINDS[*]})"
}

kind_dir() { printf '%s/%s' "$BACKUP_ROOT" "$1"; }

retention_keep_for() {
  case "$1" in
    scheduled) printf '%s' "$BACKUP_SCHEDULED_KEEP" ;;
    pre-deploy) printf '%s' "$BACKUP_PRE_DEPLOY_KEEP" ;;
    manual) printf '%s' "$BACKUP_MANUAL_KEEP" ;;
    pre-restore) printf '%s' "$BACKUP_PRE_RESTORE_KEEP" ;;
  esac
}

ensure_layout() {
  local kind
  mkdir -p "$BACKUP_ROOT" "$BACKUP_STATE_DIR" "$BACKUP_STAGING_DIR"
  chmod 0700 "$BACKUP_ROOT"
  for kind in "${BACKUP_KINDS[@]}"; do mkdir -p "$(kind_dir "$kind")"; done
}

# Serialises backup and restore runs across containers sharing the volume.
acquire_lock() {
  ensure_layout
  exec 9>"$BACKUP_LOCK_FILE"
  if ! flock -n 9; then
    log "Another backup/restore is running; waiting up to ${BACKUP_LOCK_WAIT_SECONDS}s"
    flock -w "$BACKUP_LOCK_WAIT_SECONDS" 9 || die "Timed out waiting for the backup lock"
  fi
}

free_space_mb() { df -Pm "$BACKUP_ROOT" | awk 'NR == 2 { print $4 }'; }

check_free_space() {
  local free
  free="$(free_space_mb)"
  if ((BACKUP_MIN_FREE_MB > 0 && free < BACKUP_MIN_FREE_MB)); then
    die "Only ${free} MB free on the backup volume (BACKUP_MIN_FREE_MB=${BACKUP_MIN_FREE_MB})"
  fi
}

# Local calendar day number, used for the "every N days" schedule.
epoch_day() { echo $(($(date -u -d "$(date +%F)" +%s) / 86400)); }
day_to_date() { date -u -d "@$(($1 * 86400))" +%F; }

# key=value files (manifests and state).
kv_get() {
  if [[ -f "$1" ]]; then grep -m1 "^$2=" "$1" | cut -d= -f2- || true; fi
}
manifest_set() { printf '%s=%s\n' "$2" "$3" >>"$1"; }

state_read() {
  if [[ -f "$BACKUP_STATE_DIR/$1" ]]; then cat "$BACKUP_STATE_DIR/$1"; fi
}
state_write() {
  printf '%s\n' "$2" >"$BACKUP_STATE_DIR/$1.tmp"
  mv -f "$BACKUP_STATE_DIR/$1.tmp" "$BACKUP_STATE_DIR/$1"
}

record_result() {
  local status="$1" kind="$2" name="$3" message="$4"
  state_write "last-$kind-result" "$(printf 'status=%s\nkind=%s\nsnapshot=%s\nat=%s\nmessage=%s' \
    "$status" "$kind" "$name" "$(date -Iseconds)" "$message")"
}

new_snapshot_name() {
  local label
  label="$(printf '%s' "${1:-}" | tr -c 'A-Za-z0-9_-' '-' | cut -c1-40)"
  printf '%s%s' "$(date +%Y%m%d-%H%M%S)" "${label:+_$label}"
}

# Completed snapshot names of one kind, oldest first.
list_kind_snapshots() {
  local dir
  dir="$(kind_dir "$1")"
  if [[ -d "$dir" ]]; then
    find "$dir" -mindepth 1 -maxdepth 1 -type d ! -name '*.partial' -printf '%f\n' | sort
  fi
}

# Newest completed snapshot (any kind) containing the relative path $1.
latest_snapshot_with() {
  local rel="$1" best="" best_name="" kind name
  for kind in "${BACKUP_KINDS[@]}"; do
    while IFS= read -r name; do
      if [[ -e "$(kind_dir "$kind")/$name/$rel" && "$name" > "$best_name" ]]; then
        best="$(kind_dir "$kind")/$name"
        best_name="$name"
      fi
    done < <(list_kind_snapshots "$kind")
  done
  printf '%s' "$best"
}

# Resolves KIND/NAME, NAME, latest or KIND/latest into an absolute directory.
resolve_snapshot() {
  local ref="${1:-}" kind="" name kinds matches=() k n
  [[ -n "$ref" ]] || die "Missing snapshot reference (see 'kstn-backup list')"
  name="$ref"
  if [[ "$ref" == */* ]]; then
    kind="${ref%%/*}"
    name="${ref#*/}"
    validate_kind "$kind"
  fi
  [[ "$name" =~ $SNAPSHOT_NAME_RE ]] || die "Invalid snapshot reference: $ref"
  if [[ -n "$kind" ]]; then kinds=("$kind"); else kinds=("${BACKUP_KINDS[@]}"); fi

  for k in "${kinds[@]}"; do
    if [[ "$name" == latest ]]; then
      n="$(list_kind_snapshots "$k" | tail -n1)"
      if [[ -n "$n" ]]; then matches+=("$k/$n"); fi
    elif [[ -d "$(kind_dir "$k")/$name" ]]; then
      matches+=("$k/$name")
    fi
  done

  if [[ "$name" == latest && ${#matches[@]} -gt 1 ]]; then
    matches=("$(printf '%s\n' "${matches[@]}" | awk -F/ '{ print $2 "\t" $0 }' | sort | tail -n1 | cut -f2)")
  fi
  ((${#matches[@]} == 1)) || die "Snapshot '$ref' not found or ambiguous; use KIND/NAME from 'kstn-backup list'"
  printf '%s/%s' "$BACKUP_ROOT" "${matches[0]}"
}

snapshot_ref() { printf '%s' "${1#"$BACKUP_ROOT"/}"; }

# Leftovers from interrupted runs. Only call while holding the lock.
remove_partial_snapshots() {
  find "$BACKUP_ROOT" -mindepth 2 -maxdepth 2 -type d -name '*.partial' -print0 |
    while IFS= read -r -d '' dir; do
      warn "Removing incomplete snapshot $(snapshot_ref "$dir")"
      rm -rf -- "$dir"
    done
}

write_checksums() {
  (
    cd "$1"
    find . -type f ! -name "$CHECKSUM_FILE" -print0 | sort -z |
      xargs -0 -r nice -n "$BACKUP_NICE" sha256sum >"$CHECKSUM_FILE"
  )
}

verify_snapshot() {
  local dir="$1"
  [[ "$(kv_get "$dir/$MANIFEST_FILE" status)" == complete ]] ||
    die "Snapshot $(snapshot_ref "$dir") is incomplete (manifest status is not 'complete')"
  [[ -f "$dir/$CHECKSUM_FILE" ]] || die "Snapshot $(snapshot_ref "$dir") has no $CHECKSUM_FILE"
  log "Verifying checksums of $(snapshot_ref "$dir")"
  (cd "$dir" && nice -n "$BACKUP_NICE" sha256sum --quiet --strict -c "$CHECKSUM_FILE") ||
    die "Checksum verification failed for $(snapshot_ref "$dir")"
}

count_files() { find "$1" -type f | wc -l | tr -d ' '; }
