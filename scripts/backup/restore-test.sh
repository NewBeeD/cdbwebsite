#!/bin/sh
# Quarterly restore test (docs/RUNBOOK.md, "Quarterly restore test"). Run on your own
# computer, NOT on Render. Needs Docker, the AWS CLI, age, and the age PRIVATE key.
#
#   BACKUP_S3_ENDPOINT=... BACKUP_S3_BUCKET=... AWS_ACCESS_KEY_ID=... \
#   AWS_SECRET_ACCESS_KEY=... AGE_KEY_FILE=~/keys/site-backup.txt \
#   sh scripts/backup/restore-test.sh [YYYY-MM-DD]
#
# Downloads one weekly export (the newest if no date is given), restores the app's data
# into a THROWAWAY local Postgres container (never into Supabase), checks the money rules
# still hold, and prints a short report to paste into the restore log. Then removes it all.
set -eu

: "${BACKUP_S3_ENDPOINT:?set BACKUP_S3_ENDPOINT}"
: "${BACKUP_S3_BUCKET:?set BACKUP_S3_BUCKET}"
: "${AGE_KEY_FILE:?set AGE_KEY_FILE to the age private key file}"
s3() { aws s3 "$@" --endpoint-url "$BACKUP_S3_ENDPOINT" --only-show-errors; }

day="${1:-$(aws s3 ls "s3://${BACKUP_S3_BUCKET}/weekly/" --endpoint-url "$BACKUP_S3_ENDPOINT" |
  awk '{print $2}' | sort | tail -n 1 | tr -d /)}"
[ -n "$day" ] || { echo "No weekly export found." >&2; exit 1; }

work=$(mktemp -d)
container="restore-test-$$"
cleanup() {
  docker rm -f "$container" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

echo "Restoring the export of ${day}..."
s3 cp "s3://${BACKUP_S3_BUCKET}/weekly/${day}/app.dump.age" "$work/app.dump.age"
age -d -i "$AGE_KEY_FILE" -o "$work/app.dump" "$work/app.dump.age"

docker run -d --name "$container" -e POSTGRES_PASSWORD=restore-test postgres:17-alpine >/dev/null
until docker exec "$container" pg_isready -U postgres >/dev/null 2>&1; do sleep 1; done
sleep 2
psql_in() { docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

# The roles Supabase has, which the grants and row-level security policies name.
psql_in -c "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;"
docker cp "$work/app.dump" "$container:/tmp/app.dump"
# Some grants name Supabase-only roles (supabase_admin...), and "schema public already
# exists": pg_restore reports those and carries on. The checks below decide pass or fail.
docker exec "$container" pg_restore -U postgres -d postgres --no-owner /tmp/app.dump \
  >"$work/restore.log" 2>&1 || true
echo "pg_restore warnings: $(grep -c 'error:' "$work/restore.log" || true) (expected: a few, about roles)"
grep 'error:' "$work/restore.log" | grep -v 'role "' | grep -v 'already exists' | head -n 10 || true

echo
echo "Restore test, export of ${day}, run $(date -u +%Y-%m-%dT%H:%MZ)"
psql_in <<'SQL'
SELECT 'tables:              ' || count(*) FROM information_schema.tables WHERE table_schema = 'public';
SELECT 'migrations applied:  ' || count(*) FROM public._prisma_migrations WHERE finished_at IS NOT NULL;
SELECT 'transactions:        ' || count(*) || ' (' || count(*) FILTER (WHERE status = 'approved') || ' approved)' FROM public.transactions;
SELECT 'audit log rows:      ' || count(*) FROM public.audit_log;
SELECT 'documents:           ' || count(*) FROM public.documents;
SELECT 'money triggers:      ' || count(*) FROM pg_trigger WHERE tgrelid = 'public.transactions'::regclass AND NOT tgisinternal;
SELECT 'newest entry:        ' || coalesce(max(created_at)::text, 'none') FROM public.transactions;
SQL

# The append-only rule must survive a restore: deleting a transaction has to be refused.
if [ "$(psql_in -c 'SELECT count(*) FROM public.transactions')" = "0" ]; then
  echo "money rule check:    skipped (no transactions yet)"
elif psql_in -c "BEGIN; DELETE FROM public.transactions; ROLLBACK;" >/dev/null 2>&1; then
  echo "money rule check:    FAILED (transactions could be deleted: the triggers are missing)"
  exit 1
else
  echo "money rule check:    ok (deleting a transaction is refused)"
fi

for f in auth-data.dump.age files.tar.age; do
  if s3 ls "s3://${BACKUP_S3_BUCKET}/weekly/${day}/${f}" >/dev/null 2>&1; then
    echo "${f}: present"
  else
    echo "${f}: MISSING"
  fi
done
echo
echo "Paste the lines above into docs/RUNBOOK.md, \"Restore test log\"."
