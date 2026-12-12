#!/usr/bin/env bash
# Developer tool: runs a local stand-in for Supabase (PostgreSQL 16 + Supabase Auth + PostgREST)
# without Docker, so the full app can be tested end to end. Not needed to use the CRM.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../.." && pwd)
ST=${STACK_DIR:-$HOME/.ebcrm-stack}; BIN=$ST/bin; PGBIN=/usr/lib/postgresql/16/bin; PGD=/var/lib/postgresql/ebcrm
SECRET=super-secret-jwt-token-with-at-least-32-characters-long
mkdir -p "$BIN/auth"
[ -x "$BIN/postgrest" ] || curl -sSL https://github.com/PostgREST/postgrest/releases/download/v12.2.3/postgrest-v12.2.3-linux-static-x64.tar.xz | tar -xJ -C "$BIN"
[ -x "$BIN/auth/auth" ] || curl -sSL https://github.com/supabase/auth/releases/download/v2.170.0/auth-v2.170.0-x86.tar.gz | tar -xz -C "$BIN/auth"
eval "$(node "$HERE/keys.mjs" $SECRET)"
printf "ANON_KEY=%s\nSERVICE_KEY=%s\n" "$ANON_KEY" "$SERVICE_KEY" > "$ST/keys.env"
rm -rf $PGD && mkdir -p $PGD && chown postgres $PGD
su postgres -c "$PGBIN/initdb -D $PGD/data -A trust -U postgres >/dev/null"
su postgres -c "$PGBIN/pg_ctl -D $PGD/data -o '-p 55433 -k $PGD -c listen_addresses=127.0.0.1' -l $PGD/log start >/dev/null"
sleep 1
PSQL="psql -h 127.0.0.1 -p 55433 -U postgres -d postgres -v ON_ERROR_STOP=1 -q"
$PSQL -f "$HERE/roles.sql"
(cd "$BIN/auth" && GOTRUE_API_HOST=127.0.0.1 PORT=9999 API_EXTERNAL_URL=http://localhost:54321/auth/v1 \
  GOTRUE_DB_DRIVER=postgres DATABASE_URL="postgres://supabase_auth_admin:authpw@127.0.0.1:55433/postgres?sslmode=disable" \
  GOTRUE_DB_NAMESPACE=auth GOTRUE_SITE_URL=http://localhost:3000 GOTRUE_URI_ALLOW_LIST="http://localhost:3000/**" \
  GOTRUE_DISABLE_SIGNUP=true GOTRUE_JWT_SECRET=$SECRET GOTRUE_JWT_EXP=3600 GOTRUE_JWT_AUD=authenticated \
  GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated GOTRUE_JWT_ADMIN_ROLES=service_role \
  GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=true GOTRUE_PASSWORD_MIN_LENGTH=10 \
  GOTRUE_SMTP_HOST=127.0.0.1 GOTRUE_SMTP_PORT=2500 GOTRUE_SMTP_ADMIN_EMAIL=admin@localhost \
  nohup ./auth > "$ST/gotrue.log" 2>&1 &)
for i in $(seq 1 30); do curl -s 127.0.0.1:9999/health >/dev/null && break; sleep 1; done
$PSQL -f "$HERE/post_auth.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do $PSQL -f "$f"; done
printf 'db-uri = "postgres://authenticator:authpw@127.0.0.1:55433/postgres"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "%s"\nserver-port = 54330\nserver-host = "127.0.0.1"\n' "$SECRET" > "$ST/pgrst.conf"
nohup "$BIN/postgrest" "$ST/pgrst.conf" > "$ST/postgrest.log" 2>&1 &
nohup node "$HERE/router.mjs" > "$ST/router.log" 2>&1 &
sleep 2
for u in "admin@demo.my:Admin Demo" "agent@demo.my:Aisyah Rahman"; do
  curl -s -o /dev/null -X POST http://127.0.0.1:54321/auth/v1/admin/users -H "apikey: $SERVICE_KEY" \
    -H "Authorization: Bearer $SERVICE_KEY" -H "Content-Type: application/json" \
    -d "{\"email\":\"${u%%:*}\",\"password\":\"Demo12345678\",\"email_confirm\":true,\"user_metadata\":{\"full_name\":\"${u#*:}\"}}"
done
printf "NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=%s\nNEXT_PUBLIC_SITE_URL=http://localhost:3000\n" "$ANON_KEY" > "$ROOT/.env.local"
echo "Local stack ready. Keys: $ST/keys.env. Run 'npm run dev', then: node tests/e2e/e2e.js $ST/keys.env"
