#!/bin/sh
# Weekly export to separate storage (docs/RUNBOOK.md, "Backups").
#
# Writes three encrypted files under s3://$BACKUP_S3_BUCKET/weekly/<date>/:
#   app.dump.age       pg_dump -Fc of the public schema: every table, trigger, rule, grant
#   auth-data.dump.age pg_dump -Fc --data-only of the auth schema (logins, two-factor)
#   files.tar.age      every file in the private Storage bucket (receipts, statements, photos)
#
# Everything is encrypted with age to BACKUP_AGE_RECIPIENT (a public key, "age1..."); the
# private key is kept OFFLINE by the admin and the treasurer, never on Render. The export
# holds private data (donor list, original receipts), so the bucket must be private too.
# Keep the bucket's lifecycle rule at 13 weeks (set in the provider's dashboard).
set -eu
set -o pipefail

need() {
  eval "value=\${$1:-}"
  if [ -z "$value" ]; then
    echo "$1 is not set." >&2
    exit 1
  fi
}
for name in DIRECT_URL BACKUP_AGE_RECIPIENT BACKUP_S3_ENDPOINT BACKUP_S3_BUCKET \
  BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY; do
  need "$name"
done

stamp=$(date -u +%Y-%m-%d)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
dest="s3://${BACKUP_S3_BUCKET}/weekly/${stamp}"

to_backup() {
  AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID" \
    AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY" \
    AWS_DEFAULT_REGION="${BACKUP_S3_REGION:-auto}" \
    aws s3 "$@" --endpoint-url "$BACKUP_S3_ENDPOINT" --only-show-errors
}

echo "Dumping the app's data..."
pg_dump --format=custom --no-owner --schema=public "$DIRECT_URL" |
  age -r "$BACKUP_AGE_RECIPIENT" >"$work/app.dump.age"

echo "Dumping the logins (auth data)..."
pg_dump --format=custom --no-owner --data-only --schema=auth "$DIRECT_URL" |
  age -r "$BACKUP_AGE_RECIPIENT" >"$work/auth-data.dump.age"

if [ -n "${SUPABASE_S3_ENDPOINT:-}" ] && [ -n "${SUPABASE_S3_ACCESS_KEY_ID:-}" ]; then
  echo "Copying the Storage files..."
  mkdir "$work/files"
  AWS_ACCESS_KEY_ID="$SUPABASE_S3_ACCESS_KEY_ID" \
    AWS_SECRET_ACCESS_KEY="${SUPABASE_S3_SECRET_ACCESS_KEY:?SUPABASE_S3_SECRET_ACCESS_KEY is not set}" \
    AWS_DEFAULT_REGION="${SUPABASE_S3_REGION:-us-east-1}" \
    aws s3 sync "s3://${SUPABASE_STORAGE_BUCKET:-documents}" "$work/files" \
    --endpoint-url "$SUPABASE_S3_ENDPOINT" --only-show-errors
  tar -C "$work/files" -cf - . | age -r "$BACKUP_AGE_RECIPIENT" >"$work/files.tar.age"
  rm -rf "$work/files"
else
  echo "SUPABASE_S3_* not set: Storage files were NOT exported this week." >&2
fi

echo "Uploading to ${dest}..."
for file in "$work"/*.age; do
  to_backup cp "$file" "${dest}/$(basename "$file")"
done

# A small, unencrypted note of what was saved (sizes only, no data).
ls -l "$work"/*.age | awk '{print $5, $NF}' | sed "s|$work/||" >"$work/manifest.txt"
to_backup cp "$work/manifest.txt" "${dest}/manifest.txt"

echo "Weekly export done: ${dest}"
cat "$work/manifest.txt"
