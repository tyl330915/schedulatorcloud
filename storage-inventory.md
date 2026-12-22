# Storage Inventory (Cloudflare Migration — Phases 0 & 3)

All browser persistence goes through `app/js/storage.js`. In cloud mode (any http/https
deployment) each semester store is one D1 document plus two department catalog documents.

## Cloud documents (Phase 3)

| Document key | `kind` | JSON shape | Who writes |
|---|---|---|---|
| `<DEPT>/schedule/<Semester> <Year>` | `schedule` | `{ faculty, courses, semesterData, facultyPreferences }` — the whole semester snapshot, including per-term `sections`, `sectionNumbers`, `faculty.currentCourses` | The app (debounced PUT of the whole snapshot, version-checked) |
| `<DEPT>/courses` | `courses` | Array of `{ div, num, title, loc, method, sem }` (catalog only — no `sections`/`sectionNumbers`) | Auto-mirrored by the adapter when catalog fields change |
| `<DEPT>/faculty` | `faculty` | Array of `{ firstName, lastName, status, email }` (roster only — no `currentCourses`/`available`/`notes`) | Auto-mirrored by the adapter when roster fields change |

- **Store name → document:** `"COR Fall 2027"` → `COR/schedule/Fall 2027`.
- **New semester:** `storage.createSemester(name)` seeds a missing schedule document from the
  target department's catalogs, resetting `sections`/`sectionNumbers`, `currentCourses`,
  `available: true`, `notes: ""`. Existing schedule documents are never overwritten; missing
  catalog keys are filled in. Works for any department/semester the user can access.
- **Catalog mirroring:** after a successful snapshot save, the adapter sanitizes the
  `courses`/`faculty` arrays and PUTs the department catalog only when the sanitized values
  differ from the cached catalog (assignment/section-count-only saves do not touch it).
  Conflicts are retried once with a fresh version.
- **Versioning:** each open store caches `{json, version, updated_by, updated_at}`. Saves send
  the loaded version; a 409 reloads the server copy and dispatches `cloudConflict`, which
  `currentStorage.js` turns into a "click to reload" banner. Polling every 30s dispatches
  `cloudUpdated` when another editor's version appears.
- **Local-only keys:** anything starting with `_` (`_sectionNumberingMigrated`,
  `_autobackupMeta`, `_autobackup:<iso>`) stays in the browser's localforage instance.
- **Mode switch:** cloud whenever `fetch` + an http(s) page exist, unless
  `localStorage['schedulator-storage-mode'] = 'local'` (or `storage.setStorageMode('local')`).
  `file://` and the test sandboxes stay on the localforage implementation.

## Local / device-only data

| Layer / location | Key | Contents | Synced to cloud? |
|---|---|---|---|
| `localStorage` | `schedulator-theme` | `"light"` or `"dark"` | No (device preference) |
| `localStorage` | `schedulator:knownStores` | JSON array of store names opened on this device | No |
| `localStorage` | `schedulator-storage-mode` | Optional `"local"` override | No |
| localforage default DB `localforage` | `currentStore` | Active semester store name | No (device UI state) |
| Semester localforage DB | `_sectionNumberingMigrated` | One-time migration flag | No (local internal) |
| Semester localforage DB | `_autobackupMeta`, `_autobackup:<iso>` | Rolling auto-backup index/snapshots (max 5) | No (local backup) |

## Importing existing local data

`storage.exportAll()` (Backup page **Export All Data**) produces a `schedulator-collated`
JSON file from the stores known to the browser (in cloud mode it reads them through the API).
`scripts/importCollated.js` turns that file into SQL upserts for the `documents` table
(one schedule snapshot per store + catalogs from each department's latest term), applied
with `npx wrangler d1 execute schedulator-db --remote --file=import.sql`.

## Cloudflare tables

| Table | Purpose |
|---|---|
| `documents (key, department, kind, json, version, updated_by, updated_at)` | One row per document key above |
| `users (email, is_admin)` | Access allow-list mirror and admin flag |
| `user_departments (email, department, role)` | Per-department viewer/editor roles |
| `audit_log (at, user_email, action, document_key, detail)` | Save history |
