# shellcheck shell=bash
# kstn-backup restore: verified, locked restore with an automatic safety backup.

cmd_restore() {
  local ref="" target_db="" explicit=false confirmed=false safety=true skip_verify=false
  local want_mongo=false want_minio=false want_uploads=false
  while (($#)); do
    case "$1" in
      --mongo) want_mongo=true explicit=true ;;
      --minio) want_minio=true explicit=true ;;
      --uploads) want_uploads=true explicit=true ;;
      --target-db)
        target_db="${2:-}"
        [[ "$target_db" =~ ^[A-Za-z0-9_-]+$ ]] || die "--target-db needs a valid database name"
        shift
        ;;
      --no-safety-backup) safety=false ;;
      --skip-verify) skip_verify=true ;;
      --yes) confirmed=true ;;
      -*) die "Unknown restore option: $1" ;;
      *)
        [[ -z "$ref" ]] || die "Only one snapshot can be restored at a time"
        ref="$1"
        ;;
    esac
    shift
  done

  local snapshot
  snapshot="$(resolve_snapshot "$ref")"
  if ! $explicit; then
    if [[ -f "$snapshot/$MONGO_ARCHIVE" ]]; then want_mongo=true; fi
    if [[ -d "$snapshot/minio" ]]; then want_minio=true; fi
    if [[ -d "$snapshot/uploads" ]]; then want_uploads=true; fi
  fi
  if [[ -n "$target_db" ]]; then
    if $explicit && { $want_minio || $want_uploads; }; then
      die "--target-db only applies to MongoDB; combine it with --mongo only"
    fi
    want_minio=false
    want_uploads=false
    want_mongo=true
  fi
  if $want_mongo && [[ ! -f "$snapshot/$MONGO_ARCHIVE" ]]; then die "Snapshot has no MongoDB archive"; fi
  if ! $want_mongo && ! $want_minio && ! $want_uploads; then die "Nothing to restore"; fi

  local touches_live=false
  if { $want_mongo && [[ -z "$target_db" ]]; } || $want_minio || $want_uploads; then
    touches_live=true
  fi
  if $touches_live && ! $confirmed; then
    die "Restore overwrites live data. Re-run with --yes, or use backup/restore.sh on the host"
  fi

  acquire_lock
  if ! $skip_verify; then
    verify_snapshot "$snapshot"
  fi

  if $touches_live && $safety; then
    local scope=mongo
    if $want_minio || $want_uploads; then scope=full; fi
    log "Creating safety backup of the current data before restoring"
    run_backup pre-restore "before-${snapshot##*/}" "$scope"
  fi

  log "Restoring $(snapshot_ref "$snapshot") (mongo=$want_mongo minio=$want_minio uploads=$want_uploads${target_db:+ target-db=$target_db})"
  if $want_mongo; then restore_mongo "$snapshot" "$target_db"; fi
  if $want_minio; then restore_minio "$snapshot"; fi
  if $want_uploads; then restore_uploads "$snapshot"; fi
  record_result success restore "$(snapshot_ref "$snapshot")" "mongo=$want_mongo minio=$want_minio uploads=$want_uploads"
  log "Restore of $(snapshot_ref "$snapshot") completed"
}
