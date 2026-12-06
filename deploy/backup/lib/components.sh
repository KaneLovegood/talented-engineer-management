# shellcheck shell=bash
# Per-component backup and restore: MongoDB database, MinIO bucket,
# legacy uploads volume and the deploy .env file.

# Copies $1 into $2. Files unchanged since snapshot $3 are hard-linked, so
# repeated full snapshots only consume space for new or modified files.
snapshot_tree() {
  local src="$1" dst="$2" link="${3:-}" rc=0
  local args=(-a --delete)
  if [[ -n "$link" && -d "$link" ]]; then args+=("--link-dest=$link"); fi
  mkdir -p "$dst"
  low_priority rsync "${args[@]}" "$src/" "$dst/" || rc=$?
  if ((rc == 24)); then
    warn "Some files vanished while copying $src (rsync exit 24); continuing"
    rc=0
  fi
  return "$rc"
}

# ---------------------------------------------------------------- MongoDB

require_mongo_config() {
  [[ -n "$BACKUP_MONGODB_URI" ]] || die "MONGODB_URI (or BACKUP_MONGODB_URI) is not configured"
  [[ -n "$BACKUP_MONGODB_DATABASE" ]] || die "MONGODB_DATABASE (or BACKUP_MONGODB_DATABASE) is not configured"
}

# Strips any /dbname path from a MongoDB URI so --db and --nsInclude/--nsFrom
# never conflict with an embedded database name. For standard mongodb:// URIs
# with credentials and no explicit authSource, preserves the path db as authSource.
mongo_uri_without_db() {
  local uri="$1" scheme rest authority db_path="" query=""
  scheme="${uri%%://*}"
  rest="${uri#*://}"
  if [[ "$rest" == *\?* ]]; then
    query="${rest#*\?}"
    rest="${rest%%\?*}"
  fi
  authority="${rest%%/*}"
  if [[ "$rest" == */* ]]; then
    db_path="${rest#*/}"
  fi
  if [[ "$scheme" == "mongodb" && "$authority" == *@* && -n "$db_path" && "$query" != *authSource=* ]]; then
    query="${query:+${query}&}authSource=${db_path}"
  fi
  printf '%s://%s/%s' "$scheme" "$authority" "${query:+?${query}}"
}

backup_mongo() {
  local dir="$1" archive="$1/$MONGO_ARCHIVE" mongo_uri
  require_mongo_config
  mongo_uri="$(mongo_uri_without_db "$BACKUP_MONGODB_URI")"
  log "MongoDB: dumping database '$BACKUP_MONGODB_DATABASE'"
  low_priority mongodump --uri="$mongo_uri" --db="$BACKUP_MONGODB_DATABASE" \
    --archive="$archive" --gzip
  [[ -s "$archive" ]] || die "MongoDB dump produced an empty archive"
  manifest_set "$dir/$MANIFEST_FILE" mongo_db "$BACKUP_MONGODB_DATABASE"
  manifest_set "$dir/$MANIFEST_FILE" mongo_archive_bytes "$(stat -c %s "$archive")"
}

# Restores collections of the snapshot database. Each restored collection is
# dropped first; collections created after the snapshot are left untouched.
restore_mongo() {
  local snapshot="$1" target_db="${2:-}" source_db dest_db mongo_uri
  require_mongo_config
  source_db="$(kv_get "$snapshot/$MANIFEST_FILE" mongo_db)"
  [[ -n "$source_db" ]] || die "Snapshot manifest has no mongo_db entry"
  dest_db="${target_db:-$BACKUP_MONGODB_DATABASE}"
  mongo_uri="$(mongo_uri_without_db "$BACKUP_MONGODB_URI")"

  local args=(
    --uri="$mongo_uri"
    --archive="$snapshot/$MONGO_ARCHIVE"
    --gzip
    --drop
    --nsInclude="${source_db}.*"
  )
  if [[ "$dest_db" != "$source_db" ]]; then
    args+=(--nsFrom="${source_db}.*" --nsTo="${dest_db}.*")
  fi
  log "MongoDB: restoring '$source_db' -> '$dest_db'"
  low_priority mongorestore "${args[@]}"
}

# ------------------------------------------------------------------ MinIO

minio_configured() {
  is_true "$BACKUP_MINIO_ENABLED" &&
    [[ "${STORAGE_PROVIDER:-minio}" == minio ]] &&
    [[ -n "${MINIO_ENDPOINT:-}" && -n "${MINIO_ROOT_USER:-}" ]] &&
    [[ -n "${MINIO_ROOT_PASSWORD:-}" && -n "${MINIO_BUCKET:-}" ]]
}

minio_connect() {
  export RCLONE_CONFIG_KSTNSRC_TYPE="s3"
  export RCLONE_CONFIG_KSTNSRC_PROVIDER="Minio"
  export RCLONE_CONFIG_KSTNSRC_ENDPOINT="$MINIO_ENDPOINT"
  export RCLONE_CONFIG_KSTNSRC_ACCESS_KEY_ID="$MINIO_ROOT_USER"
  export RCLONE_CONFIG_KSTNSRC_SECRET_ACCESS_KEY="$MINIO_ROOT_PASSWORD"
  export RCLONE_CONFIG_KSTNSRC_FORCE_PATH_STYLE="true"
  export RCLONE_CONFIG_KSTNSRC_ENV_AUTH="false"
}

backup_minio() {
  local dir="$1" staging prev buckets
  if ! minio_configured; then
    warn "MinIO: not configured or disabled, skipping object storage"
    manifest_set "$dir/$MANIFEST_FILE" minio skipped
    return 0
  fi
  staging="$BACKUP_STAGING_DIR/minio/$MINIO_BUCKET"
  prev="$(latest_snapshot_with "minio/$MINIO_BUCKET")"
  mkdir -p "$staging"
  minio_connect

  buckets="$(rclone lsf --dirs-only kstnsrc:)"
  if ! printf '%s\n' "$buckets" | grep -Fxq "${MINIO_BUCKET}/"; then
    warn "MinIO: bucket '$MINIO_BUCKET' does not exist yet, skipping object storage"
    manifest_set "$dir/$MANIFEST_FILE" minio skipped
    return 0
  fi

  # The staging mirror is incremental: only new or changed objects are downloaded.
  log "MinIO: syncing bucket '$MINIO_BUCKET' into staging"
  low_priority rclone sync --fast-list "kstnsrc:$MINIO_BUCKET" "$staging"

  log "MinIO: writing snapshot copy${prev:+ (hard-linked to $(snapshot_ref "$prev"))}"
  snapshot_tree "$staging" "$dir/minio/$MINIO_BUCKET" "${prev:+$prev/minio/$MINIO_BUCKET}"
  manifest_set "$dir/$MANIFEST_FILE" minio_bucket "$MINIO_BUCKET"
  manifest_set "$dir/$MANIFEST_FILE" minio_files "$(count_files "$dir/minio/$MINIO_BUCKET")"
}

# Uploads snapshot objects into the configured bucket. Objects created after
# the snapshot are kept (orphans are harmless; deleting them is not reversible).
restore_minio() {
  local snapshot="$1" source_bucket
  minio_configured || die "MinIO is not configured in this container"
  source_bucket="$(kv_get "$snapshot/$MANIFEST_FILE" minio_bucket)"
  [[ -n "$source_bucket" && -d "$snapshot/minio/$source_bucket" ]] ||
    die "Snapshot has no MinIO data"
  minio_connect
  rclone mkdir "kstnsrc:$MINIO_BUCKET"
  log "MinIO: restoring '$source_bucket' -> bucket '$MINIO_BUCKET'"
  low_priority rclone copy --fast-list "$snapshot/minio/$source_bucket" "kstnsrc:$MINIO_BUCKET"
}

# ---------------------------------------------------------------- Uploads

backup_uploads() {
  local dir="$1" prev
  if [[ ! -d "$BACKUP_UPLOADS_SOURCE" ]]; then
    warn "Uploads: $BACKUP_UPLOADS_SOURCE is not mounted, skipping"
    manifest_set "$dir/$MANIFEST_FILE" uploads skipped
    return 0
  fi
  prev="$(latest_snapshot_with uploads)"
  log "Uploads: snapshotting $BACKUP_UPLOADS_SOURCE"
  snapshot_tree "$BACKUP_UPLOADS_SOURCE" "$dir/uploads" "${prev:+$prev/uploads}"
  manifest_set "$dir/$MANIFEST_FILE" uploads_files "$(count_files "$dir/uploads")"
}

# Copies snapshot files back without deleting files created afterwards.
restore_uploads() {
  local snapshot="$1" target="$BACKUP_UPLOADS_RESTORE_TARGET"
  [[ -d "$snapshot/uploads" ]] || die "Snapshot has no uploads data"
  [[ -d "$target" && -w "$target" ]] ||
    die "Uploads target $target is not mounted writable; run restores through backup/restore.sh (compose profile 'restore')"
  log "Uploads: restoring into $target"
  low_priority rsync -a "$snapshot/uploads/" "$target/"
}

# ------------------------------------------------------------- Deploy env

# The deploy .env holds secrets (JWT, AI_SECRET_ENCRYPTION_KEY, ...) needed to
# read restored data; it is stored with 0600 and never restored automatically.
backup_env_file() {
  local dir="$1"
  if [[ -f "$BACKUP_ENV_FILE_SOURCE" ]]; then
    install -m 0600 "$BACKUP_ENV_FILE_SOURCE" "$dir/deploy.env"
    manifest_set "$dir/$MANIFEST_FILE" env_file yes
  else
    warn "Deploy env: $BACKUP_ENV_FILE_SOURCE not found, skipping"
    manifest_set "$dir/$MANIFEST_FILE" env_file no
  fi
}
