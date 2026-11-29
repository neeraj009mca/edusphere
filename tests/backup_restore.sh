#!/usr/bin/env bash
set -Eeuo pipefail
test "${EDU_DISPOSABLE_BACKUP_TEST:-}" = 1 || { echo 'Disposable CI backup test only' >&2; exit 1; }
cd "$(dirname "$0")/.."
db=edusphere
restore="edu_restore_ci_$$"
work=$(mktemp -d)
compose=(docker compose -f compose.yaml exec -T db)
cleanup(){ "${compose[@]}" dropdb -U postgres --if-exists "$restore" >/dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT
# Refuse to touch a database without the synthetic smoke-test tenants.
test "$("${compose[@]}" psql -U postgres -d "$db" -Atq -c "select count(*) from tenants where name in ('Test Alpha','Test Beta')")" = 2
"${compose[@]}" pg_dump -U postgres -Fc "$db" >"$work/backup.dump"
test -s "$work/backup.dump"
"${compose[@]}" createdb -U postgres "$restore"
"${compose[@]}" pg_restore -U postgres --exit-on-error -d "$restore" <"$work/backup.dump"
counts(){
 "${compose[@]}" psql -U postgres -d "$1" -Atq -v ON_ERROR_STOP=1 <<'SQL'
SELECT format('SELECT %L || '':'' || count(*) FROM %I.%I;',tablename,schemaname,tablename)
FROM pg_tables WHERE schemaname='public' ORDER BY tablename
\gexec
SQL
}
counts "$db" >"$work/before"
counts "$restore" >"$work/after"
diff -u "$work/before" "$work/after"
tenant=$("${compose[@]}" psql -U postgres -d "$restore" -Atq -c "select id from tenants where name='Test Alpha'")
[[ "$tenant" =~ ^[0-9a-f-]{36}$ ]]
expected=$("${compose[@]}" psql -U postgres -d "$restore" -Atq -c "select count(*) from students where tenant_id='$tenant'")
test "$expected" -gt 0
actual=$("${compose[@]}" env PGPASSWORD=dev-app-only psql -h 127.0.0.1 -U edu_app -d "$restore" -Atq -v ON_ERROR_STOP=1 -c "select count(*) from students; begin; select set_config('edu.tenant','$tenant',true); select count(*) from students; commit; select count(*) from students;" | grep -E '^[0-9]+$')
test "$actual" = "$(printf '0\n%s\n0' "$expected")"
printf 'Disposable backup/restore verified: matching public table counts, restored runtime permissions and tenant-context reset.\n'
