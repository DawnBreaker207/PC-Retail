#!/usr/bin/env bash
set -euo pipefail

# Restore 1 file SQL vào DB chỉ định (mặc định tạo DB test để không ghi đè DB sống)
# Usage: ./restore.sh <path_to_sql_file> <target_db_name>
if [ $# -lt 2 ]; then
  echo "Usage: $0 <sql_file> <target_db_name>"
  exit 1
fi

SQL_FILE="$1"
TARGET_DB="$2"
NAMESPACE="${NAMESPACE:-pc-retail}"
DB_USER="${DB_USER:-dawn}"

echo "Creating database $TARGET_DB (if not exists)..."
kubectl -n "$NAMESPACE" exec deploy/postgres -- psql -U "$DB_USER" -d postgres -c "CREATE DATABASE \"$TARGET_DB\";" || true

echo "Restoring $SQL_FILE into $TARGET_DB..."
kubectl -n "$NAMESPACE" exec -i deploy/postgres -- psql -U "$DB_USER" -d "$TARGET_DB" < "$SQL_FILE"

echo "Restore completed for $TARGET_DB"
