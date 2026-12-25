# Runbook: running the website in production

How to deploy, roll back, restore, and handle the usual emergencies. Written for the admin
and whoever helps with the technical side. Keep it next to the code, and update it whenever
the set-up changes.

**Where things live**

| What | Where |
|---|---|
| Website (Node server) | Render, Web Service `danphil-site` (**free** instance for now, Virginia; see 11) |
| Scheduled jobs | GitHub Actions, `.github/workflows/scheduled.yml`: `weekly-export`, `nightly-check`, `report-reminder` |
| Set-up as code | `render.yaml` (Blueprint). Secrets are never in it: they are entered in Render |
| Database, logins, files | Supabase production project (Postgres, Auth, a PRIVATE Storage bucket `documents`) |
| Weekly export | An S3-compatible bucket at a different provider (Backblaze B2 or Cloudflare R2), encrypted |
| Code | GitHub, branch `main`. CI: `.github/workflows/ci.yml` |
| Errors | Render > `danphil-site` > Logs (search `server_error`), plus email to `ADMIN_NOTIFY_EMAIL` |
| Analytics | Plausible or Umami (no cookies) |

Times: schedules are in UTC. Dominica is UTC-4 all year.

**On the free instance (for now)** the site goes to sleep after 15 minutes with no visitors,
and the next visitor waits about a minute while it wakes. That includes `/emergency`: during
storm season, or once the site is announced, move to a paid instance (11).

---

## 1. First-time set-up (do once, in this order)

Nothing here runs on its own. Each step is done by a person, deliberately.

### 1.1 Supabase production project

1. Create a **new** Supabase project for production (never reuse the dev one). Plan: **Pro**,
   so daily backups are kept (see 1.5). Region: US East (closest to Dominica and to Render
   Virginia).
2. Authentication > Sign In / Providers > Email: turn **off** "Allow new users to sign up".
   Keep email confirmation on.
3. Authentication > Multi-Factor: TOTP **enabled**.
4. Authentication > URL Configuration: Site URL = the live address (the Render
   `onrender.com` address until the domain is bought). Add the same as a redirect URL.
5. Authentication > Emails > SMTP: set up custom SMTP (the built-in sender is heavily
   rate-limited). The same provider as `EMAIL_FROM` (Resend) works.
6. Authentication > Emails > Templates:
   - Invite: link to `{{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/admin/set-password`
   - Reset password: the same with `type=recovery`.
   Supabase may only let you edit templates once custom SMTP (step 5) is set up. Until then
   the first admin uses `--link` (1.6); set up SMTP and the templates before inviting anyone
   from `/admin/users` or using "Forgot password".
7. Storage: create a bucket named `documents`, **Public bucket: OFF**. Never make it public:
   the site hands out short-lived links only after checking each file.
8. Storage > Settings > S3 connection: create an access key for the weekly export
   (`SUPABASE_S3_*`). Note the endpoint.
9. Project Settings > Database: copy the **transaction pooler** string (port 6543) for
   `DATABASE_URL`, and the **direct / session** string (port 5432) for `DIRECT_URL`.
10. Project Settings > API keys: copy the publishable key and the secret key.

### 1.2 Run the migrations (no seed data)

From your own computer, with a `.env` that points at **production** (`DIRECT_URL`):

```sh
npm run db:deploy          # applies prisma/migrations, including every money rule
```

**Never** run `npm run db:seed` against production: the seed is SAMPLE data, and money
entries can't be deleted afterwards. After the first deploy Render also runs
`npm run db:deploy` in every build (before `npm run build`), so later migrations go out
with the code. Then point your local `.env` back at dev.

### 1.3 The weekly export bucket and key

1. At a provider **other than** Supabase and Render (Backblaze B2 or Cloudflare R2), create
   a **private** bucket, e.g. `site-backups`, and an access key that can only write and read
   that bucket. Add a lifecycle rule: delete objects older than 13 weeks.
2. On your own computer: `age-keygen -o site-backup-key.txt`. It prints the public key
   (`age1...`): that goes into GitHub as the `BACKUP_AGE_RECIPIENT` secret (1.4a).
3. Keep `site-backup-key.txt` (the PRIVATE key) **offline**: on two USB sticks, one with the
   admin and one with the treasurer, plus a printed copy in a sealed envelope. Never upload
   it to Render, GitHub, Supabase or email. Without it the exports can't be read, by anyone.

### 1.4 Render

1. Render dashboard > New > Blueprint > pick the GitHub repo. Render reads `render.yaml`
   and creates the web service (free plan).
2. It asks for every `sync: false` value. Fill them in from 1.1 and 1.3 (`.env.example`
   says what each one is). `NEXT_PUBLIC_SITE_URL`: the `https://danphil-site.onrender.com`
   address for now. Leave optional ones blank (Turnstile, analytics, webhook).
3. Settings > Build & Deploy > Auto-Deploy = **After CI checks pass** (the
   Blueprint sets `autoDeployTrigger: checksPass`; check it took). This needs the Render
   GitHub app to see the CI checks on `main`.
4. Settings > Notifications: send deploy failures to the admin's email.
5. First deploy, then check: `/api/health` says `{"status":"ok"}`, `/emergency` loads,
   the home page loads on a phone.

### 1.4a GitHub secrets for the scheduled jobs

GitHub repo > Settings > Secrets and variables > Actions > New repository secret, one each:

| Secret | For | Value |
|---|---|---|
| `SITE_URL` | nightly check, reminder | the live address, e.g. `https://danphil-site.onrender.com` |
| `DATABASE_URL` | reminder (reads only) | as on Render |
| `DIRECT_URL` | weekly export | as on Render |
| `EMAIL_API_KEY`, `EMAIL_FROM`, `ADMIN_NOTIFY_EMAIL` | all three | as on Render |
| `BACKUP_AGE_RECIPIENT` | weekly export | the age public key (1.3) |
| `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_REGION`, `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` | weekly export | the backup bucket (1.3) |
| `SUPABASE_S3_ENDPOINT`, `SUPABASE_S3_REGION`, `SUPABASE_S3_ACCESS_KEY_ID`, `SUPABASE_S3_SECRET_ACCESS_KEY` | weekly export | Supabase Storage S3 access (1.1) |

Then Actions > Scheduled jobs > Run workflow, once per job, to check each works. Only people
with admin access to the GitHub repo can see or change these: keep that list short, and
turn on two-factor for every one of them on GitHub.

### 1.5 Supabase daily backups

Pro plan projects are backed up daily by Supabase and kept for 7 days (Database > Backups).
Nothing to switch on, but check the list shows a backup from the last 24 hours. For
restoring to any minute (not just daily), Point-in-Time Recovery is a paid add-on; consider
it once real money entries are coming in. Supabase's backups do **not** include Storage
files; the weekly export does.

### 1.6 The first admin

From your own computer, with `.env` pointing at production:

```sh
npm run admin:create -- admin@example.org "Full Name"
```

It sends an invite email and gives that login the admin role. If the email templates aren't
set up yet, add `--link` at the end: no email is sent, and the script prints a one-time
link instead (valid about an hour). Open it yourself and share it with nobody. Accept the invite, set a
password, and set up two-factor at the first sign-in. Everyone else is invited from
`/admin/users` (see 7).

### 1.7 Custom domain (TODO-CONFIRM: not bought yet)

1. Buy the domain.
2. In `render.yaml`, uncomment `domains:` under `danphil-site` and put the real names.
   Commit; after CI passes, Render > Blueprints > Sync (or add the domain in the service's
   Settings > Custom Domains).
3. Add the DNS records Render shows (CNAME for `www`, ALIAS/A for the bare domain). Render
   issues and renews the HTTPS certificate itself.
4. Change `NEXT_PUBLIC_SITE_URL` to `https://<domain>` on the web service **and** on the two
   `SITE_URL` GitHub secret, then redeploy the web service (it is baked in at build time: share links,
   link previews, the CSP and HSTS all use it).
5. Supabase > Authentication > URL Configuration: change the Site URL and redirect URL.
6. Analytics: change the site's domain there too.

### 1.8 Analytics (optional, privacy-friendly)

Plausible (hosted, paid) or Umami (self-hosted or Umami Cloud). Both work without cookies,
so no cookie banner is needed. Set on the web service, then redeploy:

| Setting | Plausible | Umami |
|---|---|---|
| `NEXT_PUBLIC_ANALYTICS_PROVIDER` | `plausible` | `umami` |
| `NEXT_PUBLIC_ANALYTICS_SCRIPT_URL` | `https://plausible.io/js/script.js` | `https://<your-umami>/script.js` |
| `NEXT_PUBLIC_ANALYTICS_DOMAIN` | the domain as added in Plausible | (not used) |
| `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` | (not used) | the website id |

Only public pages load the script (never `/admin` or `/emergency`). The script's site is
allowed by the CSP automatically. Mention it in the privacy policy.

### 1.9 Error monitoring

Built in, no extra service (`instrumentation.ts`, `lib/error-report.ts`):

- Every server error is written to the logs as one line with `"tag":"server_error"`:
  Render > `danphil-site` > Logs, search `server_error`.
- With email set up, the admin gets an email per error (the same error at most once an
  hour, at most 10 an hour). No query strings, headers or form data are ever included.
- Optional: `ERROR_ALERT_WEBHOOK_URL`, an https chat webhook (Slack style `{"text": ...}`).
- The nightly check (2:00 Dominica) emails the admin if `/api/health` or `/emergency` stops
  answering, and Render notifies on the failed run.
- For longer log history, Render > Workspace > Log Streams can forward logs to a log service.

---

## 2. Deploying a change

1. Make the change on a branch, open a pull request, let CI pass, merge into `main`.
2. CI runs again on `main`. When it passes, Render builds and deploys **automatically**: the
   build runs `npm run db:deploy` (new migrations), then `npm run build`, and Render switches
   to the new version only after `/api/health` answers. The old version keeps serving until
   then. On the free instance a migration that worked stays applied even if the build after
   it fails, so a failed build may leave the old code on a newer database (see 3).
3. Check: Render > `danphil-site` > Events shows "Deploy live"; open the site on a phone.

Changing an environment variable: Render > service > Environment. A `NEXT_PUBLIC_*` value is
built into the pages, so it needs a new deploy (Manual Deploy > Deploy latest commit).

**A migration that changes the database is the risky part.** Money rules live in the
database; a migration can't be undone by rolling back the code. Test every migration on the
dev database and in `npm test` (`prisma/rules.test.ts`) first.

---

## 3. Rolling back

The site misbehaves after a deploy:

1. Render > `danphil-site` > Events > pick the last good deploy > **Rollback**. It is live in
   about a minute. Rolling back switches off auto-deploy for the service: turn it back on
   once `main` is fixed.
2. Fix forward on `main` (revert the bad commit with `git revert`, never force-push).
3. If the bad deploy included a **migration**: the rolled-back code runs against the newer
   database. Adding tables or columns is usually harmless. If it is not, write a new
   migration that undoes it; never edit or delete an applied migration, and never delete
   money rows (they are append-only by design). If data was damaged, see 4.

---

## 4. Restoring a backup

There are two kinds of backup:

| | Supabase daily backup | Weekly export (ours) |
|---|---|---|
| What | The whole database | App data (`public` schema), login data, every Storage file |
| How old | Up to 24 hours (kept 7 days) | Up to 7 days (kept 13 weeks) |
| Where | Inside Supabase | A separate provider, encrypted |
| When to use | A bad change or deletion, the project itself is fine | Supabase project lost, or the problem is older than 7 days |

**Before any restore:** switch emergency mode on with a message such as "The site is being
repaired; figures may be out of date" (5), and tell the treasurer: entries made after the
backup time will need entering again.

### 4.1 From a Supabase daily backup

Supabase > Database > Backups > pick the day > Restore. The project is unavailable for a
few minutes and everything after that backup is lost. Then: check `/api/health`, the Every
Dollar totals, and the newest entries in `/admin/money`.

### 4.2 From the weekly export (new Supabase project)

1. Make a new Supabase project and set it up as in 1.1 (bucket, auth settings, templates).
2. Download and decrypt (on your own computer, with the private key):
   ```sh
   aws s3 cp --endpoint-url "$BACKUP_S3_ENDPOINT" --recursive \
     "s3://$BACKUP_S3_BUCKET/weekly/YYYY-MM-DD/" ./restore/
   age -d -i site-backup-key.txt -o restore/app.dump       restore/app.dump.age
   age -d -i site-backup-key.txt -o restore/auth-data.dump restore/auth-data.dump.age
   age -d -i site-backup-key.txt -o restore/files.tar      restore/files.tar.age
   ```
3. Logins first (so `users.id` still matches each Auth login), then the app data, using the
   new project's **direct** connection string:
   ```sh
   pg_restore --no-owner --data-only -d "$NEW_DIRECT_URL" restore/auth-data.dump
   pg_restore --no-owner -d "$NEW_DIRECT_URL" restore/app.dump
   ```
   The app dump holds the tables, every money rule (triggers, grants, row-level security)
   and the migration history, so do **not** run `db:deploy` before it. Run it after, to apply
   anything newer than the export. pg_restore prints a few errors about Supabase roles and
   "already exists": those are expected; anything else, stop and ask for help.
4. Files: `mkdir files && tar -xf restore/files.tar -C files`, then upload them to the new
   `documents` bucket with the same paths
   (`aws s3 sync files "s3://documents" --endpoint-url <new project's S3 endpoint>`).
5. Point Render's `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SECRET_KEY`
   and the `SUPABASE_S3_*` values at the new project; redeploy.
6. Check: sign in, Every Dollar totals, a public photo, a receipt in `/admin/money`.
7. Delete the decrypted files from your computer.

If the login data can't be restored, skip it: invite the team again from a fresh
`npm run admin:create`, and they will need new `users` rows (the old ones point at old
login ids). Ask for help before doing this with money roles involved.

---

## 5. Turning on emergency mode

For a storm, flood or other emergency. Takes a minute, from a phone:

1. Sign in at `/admin` (admin role).
2. **Settings** > Emergency mode: tick it on, write a short message ("Hurricane warning:
   shelters open, see the emergency page"), save.
3. Every page now shows the banner with a link to `/emergency`, and Emergency is first in the
   menu, within about a minute.
4. **Emergency** (`/admin/emergency`, admin or editor): update shelters, phone numbers, roads
   and supplies by village. Each change shows on `/emergency` within a minute.
5. Relief donations: on `/admin/emergency`, "Set up the Relief project" (once). Relief money
   is always in the restricted books.
6. "Check on someone" requests arrive at `/admin/checks` (admin and volunteers).
7. Afterwards: Settings > switch emergency mode off. `/emergency` stays up ("No emergency right
   now").

`/emergency` is a tiny page with no JavaScript, under 30 KB, so it loads on weak signal.
Share its link on WhatsApp.

---

## 6. A compromised account (or a lost phone)

Someone's password, email or phone may be in the wrong hands:

1. **Switch the login off at once**: `/admin/users` > that person > "Switch off ...'s login".
   This bans it in Supabase Auth and the site refuses it on the very next click (every admin
   page checks `users.active`). If it is your own admin login and you can't sign in, another
   admin does it; if there is no other admin, Supabase dashboard > Authentication > Users >
   that user > Ban (and see the last step).
2. **Look at what it did**: `/admin/audit` (admin only), filter by that person and the days
   in question. Money entries can't be changed or deleted, and nobody can approve their own,
   so a bad entry shows up there. Correct it with a new correcting entry ("Correct this
   entry"), approved by someone else.
3. **Lost phone only** (two-factor): `/admin/users` > "Reset two-factor (lost phone)". They set
   it up again at the next sign-in.
4. **Password**: they use "Forgot password" on the sign-in page once switched back on, and pick
   a new one. Also change the password of their email account first if that was the way in.
5. Switch the login back on only once you are sure, and ask them to set up two-factor again.
6. **A leaked secret** (`SUPABASE_SECRET_KEY`, a database password, an email or backup key):
   - Supabase secret key: Project Settings > API keys > create a new secret key, put it in
     Render (`SUPABASE_SECRET_KEY`), redeploy, then delete the old key.
   - Database password: Project Settings > Database > Reset password; update `DATABASE_URL`
     and `DIRECT_URL` on the web service and in the GitHub secrets.
   - `EMAIL_API_KEY`, `TURNSTILE_SECRET_KEY`, `BACKUP_S3_*`, `SUPABASE_S3_*`: make a new key
     at the provider, update Render, delete the old key.
   - The age private key: make a new pair, change `BACKUP_AGE_RECIPIENT`, and delete the old
     exports once a new one has run.
7. Write down what happened and when (a short note in the admin's records).

---

## 7. Adding a new admin user (or any team member)

1. `/admin/users` (admin only) > Invite: their email, name and roles. Give the fewest roles
   that do the job (treasurer, reviewer, board member, editor, project lead, volunteer).
2. They get an invite email, set a password, and set up two-factor (required for admin,
   treasurer, reviewer, board member and volunteer).
3. Remember: nobody approves money they entered, so the treasurer needs a second money person
   (reviewer, or a board member for the Fund) to approve.
4. Someone leaving: switch their login off (6, step 1). Logins are never deleted, so the
   audit log keeps their name.

---

## 8. Scheduled jobs

| Job | When (Dominica) | What | If it fails |
|---|---|---|---|
| `weekly-export` | Sun 03:00 | `scripts/backup/export.sh` (in its Docker image): encrypted pg_dump + Storage files to the backup bucket | GitHub emails whoever owns the repo. Check the run's log; usually an expired key. Run it again by hand |
| `nightly-check` | daily 02:00 | `scripts/cron/check-site.mjs`: `/api/health` and `/emergency` answer (waits for a sleeping instance to wake) | Email to the admin. See 9 |
| `report-reminder` | 3rd and 10th, 09:00 | `scripts/cron/report-reminder.mjs`: emails what's left to publish at `/admin/reports` for last month | Publish the report by hand anyway |

Run one now: GitHub > Actions > Scheduled jobs > Run workflow > pick the job. Each needs email
set up to send anything; with email off it only writes to its log.

GitHub may start a scheduled run a few minutes late, and it pauses the schedules of a repo
with no commits for 60 days (it emails first): Actions > Scheduled jobs > Enable workflow.

---

## 9. The site is down

0. On the free instance, a first visit after 15 quiet minutes takes about a minute: that is
   the instance waking, not an outage. Wait a minute and try again.
1. Open `/api/health`. No answer: Render > `danphil-site` > Events and Logs. A failed deploy
   leaves the old version running; a crash restarts by itself. If the last deploy broke it,
   roll back (3).
2. Health OK but pages fail: probably the database. Supabase dashboard > project status;
   Logs > search `server_error`. Supabase outages: status.supabase.com.
3. Render outage: status.render.com. Nothing to do but wait; tell people on WhatsApp.
4. `/emergency` needs the database only for its items. Keep the key phone numbers in the
   WhatsApp channel too during storm season, in case.

---

## 10. Quarterly restore test

Every three months (January, April, July, October), prove the weekly export can actually be
restored. About 20 minutes, on your own computer, never touching production:

1. Needs Docker, the AWS CLI, `age`, and the age private key.
2. Run:
   ```sh
   BACKUP_S3_ENDPOINT=... BACKUP_S3_BUCKET=... \
   AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=... \
   AGE_KEY_FILE=/path/to/site-backup-key.txt \
   sh scripts/backup/restore-test.sh
   ```
   It downloads the newest export, restores it into a throwaway local Postgres, counts the
   tables, entries and audit rows, checks the money rules are still there (deleting an entry
   must be refused), and checks the login and file exports exist. Then it deletes everything.
3. Compare the entry count with `/admin/money`, allowing for the week since the export.
4. Also check Supabase > Database > Backups shows a backup from the last 24 hours.
5. Write the result below. A failed test is fixed before anything else.

### Restore test log

| Date | Export of | Tables | Entries | Rules ok | Files present | Done by | Notes |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

---

## 11. Moving to a paid instance

Do it before the site is announced widely, or before storm season: a paid instance never
sleeps, so `/emergency` and every page answer at once.

1. In `render.yaml`: `plan: starter`; change `buildCommand` to `npm ci && npm run build`;
   uncomment `preDeployCommand: npm run db:deploy` (migrations then run after a good build,
   just before the new version goes live). Commit to `main`; after CI, Render > Blueprints >
   Sync, and check the service shows the new plan.
2. Optional: move the scheduled jobs to Render Cron Jobs (they then run beside the site, and
   the secrets live in one place). The scripts are the same; delete
   `.github/workflows/scheduled.yml` and the GitHub secrets once the Render jobs work.
