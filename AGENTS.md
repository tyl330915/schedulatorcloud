# Agent Working Conventions — SchedulatorCloud

Rules for any agent working in this repository. Follow them on every change.

## 1. Always update changes.md (REQUIRED)

Every code change — fix, feature, or tweak — MUST be recorded in `changes.md` in the same commit:

- Append a new numbered entry at the end: `## N. Short title (YYYY-MM-DD)` (continue the existing numbering).
- Use the established format: **Symptom** (if a bug), **Root cause**, **Fix** (files + what changed), **Tests/Verification**, and any caveats.
- Never rewrite or reorder older entries; append only.

## 2. Commit and push every change

The user deploys through GitHub Pages from `master`, so push after committing. Leave the user's personal files (`Schedulator Questions.docx`, `.bak` files) out of commits.

## 3. Verify before claiming done

- JS touched: `node --check <file>` for each, then run the test suites:
  - `node tests/report.countClasses.test.js`
  - `node tests/collatedImport.test.js`
  - `node tests/sectionNumbers.helpers.test.js`
  - `node tests/courseReduceSection.test.js`
- New logic worth regression-testing gets a `vm`-sandbox test in `tests/` (real source files, stubbed DOM/store — follow the existing harnesses). Watch tests fail first (TDD), then pass.

## 4. Architecture facts that matter

- `app/js/schema.js` is the single source of truth for the data model (record shapes, normalization, section-number helpers). It loads before every other script.
- Data lives in per-semester localforage stores named like "COR Fall 2027"; everything is per-origin and per-browser (local vs. tyl330915.github.io keep separate stores).
- Courses-page table rows are full record copies — any field left off a row projection is wiped on the next table save (see changes.md #65).
- Section numbers are stable: never renumber; removals leave gaps; increases refill the lowest gap (`appendSectionNumbers`). Assignments are carried across rebuilds by `sectionNum` (`preserveAssignedFaculty`).
