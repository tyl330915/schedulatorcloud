# Cloudflare Setup Runbook

The live project is a Cloudflare Pages project named `schedulatorcloud` (Direct Upload, not Git-connected) with a D1 database, an R2 backup bucket, Cloudflare Access in front of both production and preview URLs, and a nightly backup Worker. This runbook records the account-level setup and the daily workflow.

## Current values

| Item | Value |
|---|---|
| Pages project | `schedulatorcloud` → https://schedulatorcloud.pages.dev |
| GitHub repo | `tyl330915/schedulatorcloud` (branch `master`) |
| D1 database | `schedulator-db` (`c480c384-fe12-423a-884b-2edd3a328cd0`), binding `DB` |
| R2 bucket | `schedulator-backups` (lifecycle: delete after ~90 days) |
| Backup Worker | `schedulator-backup`, cron `0 7 * * *` (07:00 UTC) |
| Access team domain | `<team>.cloudflareaccess.com` → `ACCESS_TEAM_DOMAIN` |
| Access AUD tags | production app + preview app, comma-separated → `ACCESS_AUD` |

`ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` are set in the Pages project for **both Production and Preview**. The backend accepts a comma-separated `ACCESS_AUD` list (`functions/_lib/access.js`).

## 1. Log in and create resources

```bash
npx wrangler login
npx wrangler d1 create schedulator-db
npx wrangler d1 migrations apply schedulator-db --remote
npx wrangler r2 bucket create schedulator-backups
```

Copy the D1 `database_id` into `wrangler.toml` and `workers/backup/wrangler.toml`.
R2 must be enabled on the account first (dashboard → Storage & Databases → R2 → Enable; free tier requires a payment method on file).

## 2. Seed users and roles

Example statements are in `seed.sql` (not committed — contains personal emails). Apply with:

```bash
npx wrangler d1 execute schedulator-db --remote --file=./seed.sql
```

- `users.is_admin = 1` grants admin (all departments + admin endpoints).
- `user_departments.role` is `viewer` (read) or `editor` (read + write); one row per department.
- A person who passes Access but is not in `users` gets `403` (never a default role).
- Adding/removing a person is two steps: Access allow-list + these tables.

## 3. Pages project

This project was created with CLI Direct Upload (`wrangler pages project create schedulatorcloud --production-branch master`), so Git pushes do **not** auto-deploy.

Deploy manually from the repo root:

```bash
npm run cf:deploy
```

This uploads the static site + the `functions/` Pages Functions bundle and applies the `DB` binding from `wrangler.toml`. Environment-variable changes in the dashboard also require a new deployment to take effect.

Pages → Settings → Runtime:

- **Fall open/closed: Fail closed** (prevents a Functions failure from bypassing checks).

## 4. Cloudflare Access

Zero Trust team name sets `ACCESS_TEAM_DOMAIN` (e.g. `frosty-silence-78d0.cloudflareaccess.com`).

1. Configure an identity provider (Google and/or One-time PIN) under Zero Trust → Access → Identity providers.
2. Protect preview URLs: Pages project → Settings → General → **Preview access → Restrict previews** (older UI calls this "Enable access policy"). This creates the preview Access application for `*.<hash>.schedulatorcloud.pages.dev`.
3. Protect production: Zero Trust → Access → Applications → open the created app → **Configure** → Public hostname → remove the `*` from Subdomain → Save (rename the app if prompted). Re-run "Restrict previews" if you also want the preview wildcard app recreated — you end with two apps: one for `schedulatorcloud.pages.dev`, one for `*.schedulatorcloud.pages.dev`.
4. Edit each app's policy to allow the seeded users' emails (or an email domain / IdP group).
5. Copy each app's **Application Audience (AUD) Tag**: in the current editor this is under **Additional settings** (or the **Details** tab, depending on UI version). Put both tags, comma-separated, into `ACCESS_AUD` for Production and Preview, plus `ACCESS_TEAM_DOMAIN`.
6. Redeploy (`npm run cf:deploy`) and verify:
   - Logged out: `https://schedulatorcloud.pages.dev/api/doc?key=COR/courses` redirects to the Access login (302).
   - Logged in (DevTools console on the site tab): `fetch('/api/doc?key=COR/courses').then(r => r.text())` returns JSON (`404 not_found` when the document doesn't exist yet), not `401`.

## 5. Backup Worker

```bash
npm run cf:backup:deploy
```

It writes `backup-YYYY-MM-DD.json` to `schedulator-backups` daily at 07:00 UTC. Failure alerts:

```bash
npx wrangler secret put ALERT_WEBHOOK_URL -c workers/backup/wrangler.toml
```

Any webhook accepting a JSON POST with `text`/`content` works.

## 6. Importing existing data into D1

Existing browser data lives in localforage/IndexedDB on the old app's origin. Export it first (Backup page → Export All Data). If the new cloud-mode app is already deployed, switch that site to local mode in the console, reload, then export:

```js
localStorage.setItem('schedulator-storage-mode', 'local'); location.reload();
```

(Remove the key afterwards to return to cloud mode.)

Generate SQL from a `schedulator-collated` export:

```bash
node scripts/importCollated.js "Schedulator all departments ...json" --out import.sql
npx wrangler d1 execute schedulator-db --remote --file=import.sql
```

This writes one `<DEPT>/schedule/<Term>` document per exported semester store and rebuilds each department's `<DEPT>/courses` / `<DEPT>/faculty` catalogs from its latest term. Re-running bumps document versions.

## 7. Local development

Copy `.dev.vars.example` to `.dev.vars` and fill in `ACCESS_TEAM_DOMAIN`/`ACCESS_AUD`, then:

```bash
npm run cf:dev
```

The API validates real Cloudflare Access JWTs, so plain `curl` calls without a valid `Cf-Access-Jwt-Assertion` header or `CF_Authorization` cookie return `401` (expected).

The browser app uses the cloud API whenever it is served over http(s). To force the old localforage/local mode (for offline testing or while developing without an Access token), set in the browser console:

```js
localStorage.setItem('schedulator-storage-mode', 'local')
```

Remove the key to return to cloud mode.

## API summary

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/doc?key=<key>` | viewer/editor/admin for that department | `{key, department, kind, json, version, updated_by, updated_at}` or 404 |
| PUT | `/api/doc?key=<key>` | editor/admin for that department | Body `{version, json}`; version 0 creates; stale version → 409 with current doc; 1 MB limit |
| GET | `/api/admin/schedules?term=Fall%202027` | admin | All departments' schedule docs for the term |
| GET | `/api/admin/export` | admin | JSON attachment with documents, users, user_departments |

Document keys: `<DEPT>/schedule/<Fall|Spring|Summer> <YYYY>`, `<DEPT>/courses`, `<DEPT>/faculty`.
