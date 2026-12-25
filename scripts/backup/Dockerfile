# Weekly export (scheduled job "weekly-export", .github/workflows/scheduled.yml): pg_dump + every Storage file,
# encrypted with age, uploaded to an S3-compatible bucket at another provider.
# pg_dump must be the same major version as Supabase's Postgres or newer: check
# Supabase > Settings > Infrastructure and bump this tag if Supabase upgrades.
FROM postgres:17-alpine

RUN apk add --no-cache aws-cli age

COPY export.sh /usr/local/bin/export.sh
RUN chmod +x /usr/local/bin/export.sh

ENTRYPOINT ["/usr/local/bin/export.sh"]
