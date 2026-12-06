# shellcheck shell=bash
# Long-running scheduler: one full backup every BACKUP_INTERVAL_DAYS days,
# started during hour BACKUP_HOUR (container TZ). State lives on the backup
# volume, so restarts and missed windows catch up at the next BACKUP_HOUR.

scheduler_tick() {
  local hour today last attempt
  hour=$((10#$(date +%H)))
  if ((hour != BACKUP_HOUR)); then return 0; fi

  today="$(epoch_day)"
  attempt="$(state_read scheduled-last-attempt-day)"
  if [[ "$attempt" == "$today" ]]; then return 0; fi
  last="$(state_read scheduled-last-success-day)"
  if [[ -n "$last" ]] && ((today - last < BACKUP_INTERVAL_DAYS)); then return 0; fi

  # At most one attempt per day; a failure is retried at the next BACKUP_HOUR.
  state_write scheduled-last-attempt-day "$today"
  if ! "$KSTN_BACKUP_SELF" run scheduled; then
    warn "Scheduled backup failed; retrying tomorrow at ${BACKUP_HOUR}:00"
  fi
}

cmd_scheduler() {
  local poll="${BACKUP_SCHEDULER_POLL_SECONDS:-60}"
  require_uint BACKUP_SCHEDULER_POLL_SECONDS "$poll"
  ensure_layout
  trap 'log "Scheduler stopping"; exit 0' TERM INT
  log "Scheduler started: full backup every ${BACKUP_INTERVAL_DAYS} day(s) at ${BACKUP_HOUR}:00 (${TZ:-UTC}), root ${BACKUP_ROOT}"
  cmd_status >&2 || true
  while true; do
    scheduler_tick || warn "Scheduler tick failed"
    sleep "$poll" &
    wait $! || true
  done
}
