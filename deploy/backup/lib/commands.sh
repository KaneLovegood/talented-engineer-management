# shellcheck shell=bash
# Backup creation, retention, listing, verification, status and health.

# Creates one snapshot. Must run with the lock held and with errexit active.
# scope: full (MongoDB + MinIO + uploads + deploy env) or mongo.
run_backup() {
  local kind="$1" label="${2:-}" scope="${3:-full}"
  local name final work manifest started
  ensure_layout
  remove_partial_snapshots
  check_free_space

  name="$(new_snapshot_name "$label")"
  final="$(kind_dir "$kind")/$name"
  work="$final.partial"
  manifest="$work/$MANIFEST_FILE"
  [[ ! -e "$final" ]] || die "Snapshot already exists: $kind/$name"
  mkdir -p "$work"
  started="$(date +%s)"
  log "Creating $kind backup '$name' (scope: $scope)"

  manifest_set "$manifest" format 1
  manifest_set "$manifest" name "$name"
  manifest_set "$manifest" kind "$kind"
  manifest_set "$manifest" label "$label"
  manifest_set "$manifest" scope "$scope"
  manifest_set "$manifest" created_at "$(date -Iseconds)"
  manifest_set "$manifest" timezone "${TZ:-UTC}"
  manifest_set "$manifest" mongodump_version "$(mongodump --version 2>/dev/null | head -n1 || true)"

  backup_mongo "$work"
  if [[ "$scope" == full ]]; then
    backup_minio "$work"
    backup_uploads "$work"
    backup_env_file "$work"
  fi

  manifest_set "$manifest" finished_at "$(date -Iseconds)"
  manifest_set "$manifest" duration_seconds "$(($(date +%s) - started))"
  manifest_set "$manifest" status complete
  write_checksums "$work"
  mv -- "$work" "$final"

  record_result success "$kind" "$name" "scope=$scope"
  if [[ "$kind" == scheduled ]]; then
    state_write scheduled-last-success-day "$(epoch_day)"
  fi
  log "Backup $kind/$name completed in $(($(date +%s) - started))s"
  apply_retention "$kind"
}

# Deletes the oldest snapshots of a kind beyond its keep count (0 = keep all).
# Hard-linked files shared with newer snapshots stay intact.
apply_retention() {
  local kind="$1" keep snapshots excess i
  keep="$(retention_keep_for "$kind")"
  if ((keep == 0)); then return 0; fi
  mapfile -t snapshots < <(list_kind_snapshots "$kind")
  excess=$((${#snapshots[@]} - keep))
  for ((i = 0; i < excess; i++)); do
    log "Retention ($kind keeps $keep): removing $kind/${snapshots[i]}"
    rm -rf -- "$(kind_dir "$kind")/${snapshots[i]}"
  done
}

cmd_run() {
  local kind="${1:-manual}" label="${2:-}" scope=full rc=0
  validate_kind "$kind"
  if [[ "$kind" == pre-deploy ]]; then scope="$BACKUP_PRE_DEPLOY_SCOPE"; fi
  acquire_lock

  # Subshell keeps errexit active inside run_backup while letting us record failures.
  set +e
  (
    set -e
    run_backup "$kind" "$label" "$scope"
  )
  rc=$?
  set -e
  if ((rc == 0)); then return 0; fi

  remove_partial_snapshots
  record_result failed "$kind" "" "exit code $rc"
  if [[ "$kind" == pre-deploy ]] && ! is_true "$BACKUP_PRE_DEPLOY_REQUIRED"; then
    warn "Pre-deploy backup failed but BACKUP_PRE_DEPLOY_REQUIRED=false; continuing"
    return 0
  fi
  die "$kind backup failed (exit code $rc)"
}

snapshot_components() {
  local dir="$1" components=()
  if [[ -f "$dir/$MONGO_ARCHIVE" ]]; then components+=(mongo); fi
  if [[ -d "$dir/minio" ]]; then components+=(minio); fi
  if [[ -d "$dir/uploads" ]]; then components+=(uploads); fi
  if [[ -f "$dir/deploy.env" ]]; then components+=(env); fi
  local IFS=,
  printf '%s' "${components[*]}"
}

cmd_list() {
  local kind name dir count=0
  ensure_layout
  printf '%-50s %-26s %s\n' SNAPSHOT CREATED COMPONENTS
  for kind in "${BACKUP_KINDS[@]}"; do
    while IFS= read -r name; do
      dir="$(kind_dir "$kind")/$name"
      printf '%-50s %-26s %s\n' "$kind/$name" \
        "$(kv_get "$dir/$MANIFEST_FILE" created_at)" "$(snapshot_components "$dir")"
      count=$((count + 1))
    done < <(list_kind_snapshots "$kind")
  done
  printf '\n%d snapshot(s). Disk used (hard links counted once): %s. Free: %s MB\n' \
    "$count" "$(du -sh "$BACKUP_ROOT" 2>/dev/null | cut -f1)" "$(free_space_mb)"
}

cmd_verify() {
  local dir
  dir="$(resolve_snapshot "${1:-}")"
  verify_snapshot "$dir"
  log "Snapshot $(snapshot_ref "$dir") is intact ($(snapshot_components "$dir"))"
}

cmd_status() {
  local kind file last next
  ensure_layout
  echo "Schedule : every ${BACKUP_INTERVAL_DAYS} day(s) at ${BACKUP_HOUR}:00 (${TZ:-UTC})"
  last="$(state_read scheduled-last-success-day)"
  if [[ -n "$last" ]]; then
    next=$((last + BACKUP_INTERVAL_DAYS))
    echo "Scheduled: last success $(day_to_date "$last"), next due $(day_to_date "$next") ${BACKUP_HOUR}:00"
  else
    echo "Scheduled: no successful scheduled backup yet (runs at the next ${BACKUP_HOUR}:00)"
  fi
  for kind in "${BACKUP_KINDS[@]}" restore; do
    file="$BACKUP_STATE_DIR/last-$kind-result"
    if [[ -f "$file" ]]; then
      printf 'Last %-11s: %s %s at %s %s\n' "$kind" "$(kv_get "$file" status)" \
        "$(kv_get "$file" snapshot)" "$(kv_get "$file" at)" "$(kv_get "$file" message)"
    fi
  done
  echo "Retention: scheduled=${BACKUP_SCHEDULED_KEEP} pre-deploy=${BACKUP_PRE_DEPLOY_KEEP} manual=${BACKUP_MANUAL_KEEP} pre-restore=${BACKUP_PRE_RESTORE_KEEP} (0 = keep all)"
  echo "Disk     : $(du -sh "$BACKUP_ROOT" 2>/dev/null | cut -f1) used, $(free_space_mb) MB free"
}

# Docker HEALTHCHECK: unhealthy when the last scheduled run failed or the
# schedule is more than one day overdue.
cmd_health() {
  local status last
  status="$(kv_get "$BACKUP_STATE_DIR/last-scheduled-result" status)"
  if [[ "$status" == failed ]]; then
    echo "unhealthy: last scheduled backup failed"
    exit 1
  fi
  last="$(state_read scheduled-last-success-day)"
  if [[ -n "$last" ]] && (($(epoch_day) - last > BACKUP_INTERVAL_DAYS + 1)); then
    echo "unhealthy: scheduled backup overdue since $(day_to_date $((last + BACKUP_INTERVAL_DAYS)))"
    exit 1
  fi
  echo "ok"
}
