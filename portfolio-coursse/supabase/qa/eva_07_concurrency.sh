#!/bin/sh
# Runs inside the local database container; copies schema only, never application rows.
set -eu
source_db=${PORTFOLIO_QA_SCHEMA_DB:?Set PORTFOLIO_QA_SCHEMA_DB to an isolated schema source}
case "$source_db" in
  ''|*[!a-zA-Z0-9_]*) echo 'ERROR: invalid PORTFOLIO_QA_SCHEMA_DB' >&2; exit 1 ;;
esac
case "$source_db" in
  eva07_*|qa_*) ;;
  postgres)
    [ "${PORTFOLIO_QA_ALLOW_POSTGRES_SOURCE:-0}" = 1 ] || {
      echo 'ERROR: postgres source requires explicit PORTFOLIO_QA_ALLOW_POSTGRES_SOURCE=1 on an isolated stack' >&2; exit 1;
    } ;;
  *) echo 'ERROR: schema source must be an isolated eva07_* or qa_* database' >&2; exit 1 ;;
esac
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
work=$(mktemp -d /tmp/eva07-concurrency.XXXXXXXX)
db=qa_eva07_$(basename "$work" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9')
created=0
cleanup() {
  if [ "$created" = 1 ]; then
    if [ "${PORTFOLIO_QA_KEEP_DB:-0}" = 1 ]; then
      echo "Preserved isolated QA database: $db"
    else
      dropdb -U postgres --if-exists --force "$db" || { echo "ERROR: could not drop temporary database $db" >&2; exit 1; }
    fi
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT HUP INT TERM
createdb -U postgres -T template0 "$db"
created=1
psql -X -q -v ON_ERROR_STOP=1 -U postgres -d "$db" -c 'drop schema public cascade; create schema extensions; create extension btree_gist with schema extensions; create extension pgcrypto with schema extensions; create extension "uuid-ossp" with schema extensions; create extension dblink with schema extensions'
# Restrict the dump to relevant schemas; no application data or database-wide settings.
echo "EVA-07 schema source: $source_db; isolated test database: $db"
pg_dump -U postgres -d "$source_db" --schema-only --no-owner --no-privileges -n public -n auth -n academic_access -n extensions > "$work/schema.sql"
sed 's/^CREATE SCHEMA extensions;$/-- pre-created for extensions/' "$work/schema.sql" > "$work/restore.sql"
psql -X -q -v ON_ERROR_STOP=1 -U postgres -d "$db" -f "$work/restore.sql" > "$work/restore.log" 2>&1 || { cat "$work/restore.log" >&2; exit 1; }
psql -X -v ON_ERROR_STOP=1 -U supabase_admin -d "$db" -f "$here/eva_07_concurrency.sql"
echo "PASS EVA-07 concurrency"
