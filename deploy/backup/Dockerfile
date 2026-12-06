# KSTN data backup image: mongodump/mongorestore + rclone + rsync,
# driven by the kstn-backup CLI. See deploy/backup/README.md.
FROM ubuntu:22.04

ARG TARGETARCH
ARG MONGO_SERIES=8.0

ENV DEBIAN_FRONTEND=noninteractive \
    TZ=Asia/Ho_Chi_Minh \
    RCLONE_CONFIG=/dev/null \
    BACKUP_ROOT=/backups

RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends ca-certificates curl gnupg rsync tzdata unzip; \
    curl -fsSL "https://www.mongodb.org/static/pgp/server-${MONGO_SERIES}.asc" \
      | gpg --dearmor -o /usr/share/keyrings/mongodb.gpg; \
    echo "deb [arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb.gpg] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/${MONGO_SERIES} multiverse" \
      > /etc/apt/sources.list.d/mongodb-org.list; \
    apt-get update; \
    apt-get install -y --no-install-recommends mongodb-database-tools; \
    curl -fsSL "https://downloads.rclone.org/rclone-current-linux-${TARGETARCH:-amd64}.zip" -o /tmp/rclone.zip; \
    unzip -q /tmp/rclone.zip -d /tmp/rclone; \
    install -m 0755 /tmp/rclone/rclone-*/rclone /usr/local/bin/rclone; \
    rm -rf /tmp/rclone /tmp/rclone.zip; \
    rclone version; mongodump --version; \
    apt-get purge -y gnupg curl unzip; \
    apt-get autoremove -y; \
    rm -rf /var/lib/apt/lists/*

COPY bin/kstn-backup /usr/local/bin/kstn-backup
COPY lib/ /usr/local/lib/kstn-backup/

# Normalise line endings in case the build context was checked out on Windows.
RUN sed -i 's/\r$//' /usr/local/bin/kstn-backup /usr/local/lib/kstn-backup/*.sh \
    && chmod 0755 /usr/local/bin/kstn-backup \
    && chmod 0644 /usr/local/lib/kstn-backup/*.sh

HEALTHCHECK --interval=10m --timeout=30s --start-period=2m --retries=1 \
  CMD ["kstn-backup", "health"]

ENTRYPOINT ["kstn-backup"]
CMD ["scheduler"]
