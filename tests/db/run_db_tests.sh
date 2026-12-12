#!/usr/bin/env bash
# Spins up a throwaway local PostgreSQL, applies the migrations and runs the security tests.
set -euo pipefail
cd "$(dirname "$0")/../.."
PGBIN=/usr/lib/postgresql/16/bin
DIR=$(mktemp -d)
PORT=55432
chown postgres "$DIR" 2>/dev/null || true
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
run "$PGBIN/initdb -D $DIR/data -A trust -U postgres >/dev/null"
run "$PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR' -l $DIR/log start >/dev/null"
trap 'run "$PGBIN/pg_ctl -D $DIR/data stop -m immediate >/dev/null"; rm -rf "$DIR"' EXIT
sleep 1
PSQL="psql -h $DIR -p $PORT -U postgres -d postgres -v ON_ERROR_STOP=1 -q"
$PSQL -f tests/db/supabase_stub.sql >/dev/null
for f in supabase/migrations/*.sql; do $PSQL -f "$f" >/dev/null; done
$PSQL -o /dev/null -f tests/db/rls_test.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'
