# Cloudflare Setup Runbook (Phases 1–2)

The repository now contains the local scaffold: Wrangler config, D1 migration, Pages Functions API, and the backup Worker. These are the account-level steps that require your Cloudflare login.

## 1. Log in

```bash
npx wrangler login
```

## 2. Create the D1 database and apply the schema

```bash
npx wrangler d1 create schedulator-db
```

Copy the printed `database_id` into **both** `wrangler.toml` and `workers/backup/wrangler.toml` (replace `REPLACE_WITH_D1_DATABASE_ID`).

```bash
npm run cf:migrate:remote
```

Local development already works with the placeholder id: `npm run cf:migrate:local`.

## 3. Create the R2 backup bucket

```bash
npx wrangler r2 bucket create schedulator-backups
```

In the Cloudflare dashboard, add a lifecycle rule to `schedulator-backups` that deletes objects older than ~90 days.

## 4. Seed users and roles

```bash
npx wrangler d1 execute schedulator-db --remote --command \
  "INSERT INTO users (email, is_admin) VALUES ('owner@example.com', 1)"

npx wrangler d1 execute schedulator-db --remote --command \
  "INSERT INTO users (email, is_admin) VALUES ('editor@example.com', 0)"
npx wrangler d1 execute schedulator-db --remote --command \
  "INSERT INTO user_departments (email, department, role) VALUES ('editor@example.com', 'COR', 'editor')"
```

Roles are `viewer` (read) or `editor` (read + write). A person in Access but not in `users` gets no access.

## 5. Deploy the Pages project

Connect the GitHub repo `tyl330915/schedulatorcloud` (branch `master`) to a Cloudflare Pages project named `schedulatorcloud` in the dashboard:

- Build command: *(none)*
- Build output directory: `/`
- The D1 binding comes from `wrangler.toml` (`binding = "DB"`).

Alternatively deploy from the CLI: `npm run cf:deploy`.

Set these Pages environment variables (for both Production and Preview):

- `ACCESS_TEAM_DOMAIN` — e.g. `your-team.cloudflareaccess.com`
- `ACCESS_AUD` — the Application Audience (AUD) tag from the Access application below

Before Access is enabled, every API request is rejected with `401` by design (fail closed).

## 6. Cloudflare Access (Phase 4)

In Zero Trust → Access → Applications:

1. Add Google as an identity provider, plus One-time PIN for users without Google.
2. Create a self-hosted application covering both the main `schedulatorcloud.pages.dev` address and the wildcard preview URLs (`*.schedulatorcloud.pages.dev`).
3. Put the application's AUD tag into `ACCESS_AUD` above.
4. Add each user's email to both the Access allow-list and the `users` / `user_departments` tables.

## 7. Deploy the backup Worker

```bash
npm run cf:backup:deploy
```

It runs daily at 07:00 UTC and writes `backup-YYYY-MM-DD.json` to `schedulator-backups`. To get failure alerts:

```bash
npx wrangler secret put ALERT_WEBHOOK_URL -c workers/backup/wrangler.toml
```

(Any Slack/Discord/webhook URL that accepts a JSON POST with `text`/`content`.)

## 8. Local development

Copy `.dev.vars.example` to `.dev.vars` and fill in the Access values, then:

```bash
npm run cf:dev
```

The API validates real Cloudflare Access JWTs, so local `curl` calls without a valid `Cf-Access-Jwt-Assertion` header or `CF_Authorization` cookie return `401` (expected).

## API summary

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/doc?key=<key>` | viewer/editor/admin for that department | `{key, department, kind, json, version, updated_by, updated_at}` or 404 |
| PUT | `/api/doc?key=<key>` | editor/admin for that department | Body `{version, json}`; version 0 creates; stale version → 409 with current doc; 1 MB limit |
| GET | `/api/admin/schedules?term=Fall%202027` | admin | All departments' schedule docs for the term |
| GET | `/api/admin/export` | admin | JSON attachment with documents, users, user_departments |

Document keys: `<DEPT>/schedule/<Fall|Spring|Summer> <YYYY>`, `<DEPT>/courses`, `<DEPT>/faculty`.
