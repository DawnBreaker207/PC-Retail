#!/usr/bin/env bash
set -euo pipefail

# Backup tất cả logical DBs trong pod PostgreSQL của namespace pc-retail
NAMESPACE="${NAMESPACE:-pc-retail}"
BACKUP_DIR="${BACKUP_DIR:-./backups/$(date +%Y%m%d_%H%M%S)}"
DB_USER="${DB_USER:-dawn}"
DBS=(dawn_auth_db dawn_user_db dawn_catalog_db dawn_order_db dawn_inventory_db dawn_payment_db dawn_notification_db dawn_ai_db)

mkdir -p "$BACKUP_DIR"

for db in "${DBS[@]}"; do
  echo "Backing up $db -> $BACKUP_DIR/${db}.sql"
  kubectl -n "$NAMESPACE" exec deploy/postgres -- pg_dump -U "$DB_USER" -d "$db" > "$BACKUP_DIR/${db}.sql"
done

echo "Backup completed at $BACKUP_DIR"
