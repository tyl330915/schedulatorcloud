# Changes Made Today

## 38. Section Numbering Redesign (2026-12-07)

### Core Architecture
- **`schema.js`** — Added `sectionNumbers` array to course record; expanded `semesterData.currSections` to individual section objects `{baseNum, sectionNum, sectionIndex, assignedFaculty}`. Added helpers: `generateSectionNumbers(baseNum, count)`, `parseSectionNumber(fullNum)`, `MAX_SECTIONS_PER_COURSE=40`. Updated normalization functions for full backward compatibility (auto-generates missing `sectionNumbers`, expands old `currSections` format, handles both faculty formats).

### Courses Page (`courses.html`, `courses.js`, `coursesCRUD.js`, `courseEditTable.js`)
- **Add modal**: New "Number of Sections" dropdown (1-40).
- **Table display**: Shows section range (e.g., "7 (01-07)").
- **Edit sections**: Increasing count appends new section numbers; decreasing checks for assigned sections in removed range → modal with faculty names → user confirms.
- **Delete**: Checks for assigned sections → shows details → user confirms.
- **CSV import**: Generates `sectionNumbers` from CSV `Sections` column.

### Assign Courses Page (`assignCoursesBuild.js`, `assignCoursesDND.js`, `assignCoursesSingleNames.js`)
- **One drop box per section** (not per course).
- **Visual grouping**: Sections grouped by base course with header rows (e.g., COR-110 header → COR-110-01, COR-110-02).
- **Drag-drop**: Stores full section number in `faculty.currentCourses.num`, updates `semesterData.currSections.assignedFaculty`.
- **Toast notification**: "Assigned [faculty] to COR-110-03".
- **Column widths**: 40% left (course), 60% right (drop box).
- **Left column format**: "COR-100-01: Course Title — Faculty Name" on one line.

### Spreadsheet Page (`spreadsheetSortSchedule.js`)
- **Removed `addSectionNumbers()` entirely** — no more renumbering on export.
- Uses stable section numbers from `faculty.currentCourses.num` directly.

### Backup/CSV Import (`backupSpreadsheet.js`, `parseCSV.js`)
- **Registrar CSV**: Generates `sectionNumbers` from section count; uses full `Section Name` (e.g., "COR-110-01") for faculty assignments.
- **Course CSV**: Generates `sectionNumbers` from `Sections` column.

### Migration (`currentStorage.js`)
- Runs **once per semester** on first load after deploy.
- Detects old format → generates `sectionNumbers`, expands `currSections`, converts `faculty.currentCourses.num` to full section numbers.
- Sets `_sectionNumberingMigrated` flag to prevent re-running.
- Handles partial migrations, concurrent tabs, and retries on failure.

### Week Grid / Schedule Individuals
- Already display `faculty.currentCourses.num` → now shows full section numbers automatically.

### UX Fixes
- **`assignCourses.css`**: Fixed left column text color in dark mode (uses `var(--text)` instead of hardcoded `#111`).
- **`assignCourses.css`**: Adjusted column widths to 40%/60%.

---

## 1. Core bug fixes
- **surveyParse.js** â€” `available = true` assignment â†’ `=== true` (surveyâ†”faculty link was silently broken); un-commented `prefEmail`; fixed `missingNames.push(...) + "."`).
- **schedDragAndDrop.js / weekDragAndDrop.js** â€” `currentPerWeek = 2 || â€¦` assignment â†’ `=== 2`.
- **weekFillClasses.js** â€” fixed `a || b && c || d` precedence so HYB/ONLSY are handled independently of `perWeek`.
- **EHS dropdown bug** â€” `value="BUS">EHS` â†’ `value="EHS"` in `index.html`, `backup.html`, `courseEditDropdowns.js`.
- **faculty.js** â€” removed undeclared globals `isDivVisible`/`showLoadDiv`; `confirmLoad()` now uses `getElementById('loadModal')`; `notes` preserved on save; removed dead `sortFacList`.
- **facEditTable.js** â€” status-dropdown off-by-one (`cellIndex.row` â†’ `row - 1`).
- **rightClick.js** â€” removed page-wide `oncontextmenu = return false`; fixed `firstDay === "M" && (a || b)` precedence; added `resolveFacultyContext`/`findFacultyIndex` so switch-single/double and switch-days work on both scheduling views.
- **courseEditDropdowns.js** â€” removed duplicated second click handler on all four dropdowns (double-save gone).
- **zoom.js** â€” `parseFloat(matrix)` â†’ NaN replaced with a tracked `zoomScale`.
- **navbar.js** â€” no more "undefined" while the store loads; output escaped.

## 2. Dead code removed
- Deleted files: `OLDbackupSpreadsheet.js`, `AtestIndex.js`, `testIndex.js`, `testHome.html`, `newSemester.js`, `saveToChangeLog.js`, `makeEditable.js`, `checkCFC.js`, `getAvailableFaculty.js` (+ their script tags).
- Removed duplicate localforage load in `index.html` and duplicate `parseBlockTime.js` in `weekGrid.html`.
- Removed dead functions: `parseTeachingTimes`/`parsePartTime`/`chopAMPM`, `parseSisterDay`, `areYouSure`, `sortFacList`.

## 3. Shared schema/store (root-cause fix)
- **schema.js** (new) â€” single source of truth for the 4 record types, `isAvailability()`, normalizers (`faculty`/`courses`/`semesterData`), `openSemesterStore()` accessor with in-memory cache + normalization, `escapeHtmlUnsafe()`, and `showToast()`.
- **currentStorage.js** â€” rewritten on `openSemesterStore`, dispatches `storeReady`.
- All 11 HTML pages load `schema.js` before `currentStorage.js`.
- **courses.js** â€” `semesterData` always written as an object, never an array.
- **weekTimeCount.js** â€” `registrarMaxPerTimePeriod` default (5) + optimized `getElementById` loops.
- **backup.js / backupSpreadsheet.js / index.js** â€” migrated all duplicate `localforage.createInstance` bootstraps to `openSemesterStore`.

## 4. Merged scheduling views
- **grid.js** (new) â€” one parameterized `buildWeekGrid({tableId, showCounters, chartInW230, dayHeaders})`; both `scheduleIndividuals.html` and `weekGrid.html` render from it (hand-duplicated `<td>` markup gone).
- **weekDragAndDrop.js** â€” re-enabled the occupancy check (counter-div aware) so the week grid rejects overlapping classes.
- `rightClick.js` now loads on `weekGrid.html`; sister draggers there get `onmousedown` for the menu.

## 5. UX / polish
- All `alert()` calls (~47) replaced with non-blocking `showToast()`.
- **facEditTable** â€” inline validation (rejects empty fields, validates email).
- **XSS** â€” `TableMaker.js` and `report.js` use `textContent`/escaping instead of unescaped `innerHTML`.
- Removed the falling-rectangle CPU-wasting animation on the home page.
- **index.html** â€” native context menu no longer blocked; toggle added; **right-click** now suppressed only over the custom menu / sister draggers.
- **README.md** â€” documents the data model.

## 6. Right-click & positioning fixes
- **rightClick.js** â€” suppress the OS context menu only when the custom menu is open or the click is on a sister dragger (DOM-walk).
- **weekGrid.html** â€” grid re-centered (`#tableDiv` center, `#dayTable` auto margins).

## 7. Dark mode + CSS consolidation
- **base.css** (new) â€” theme CSS variables for light + `[data-theme="dark"]`; single source for shared button/table/dialog/dragger/context-menu styles; adds the 5px body side gutter.
- **theme.js** (new) â€” applies theme before first paint, persists in localStorage, injects the â˜€ï¸/ðŸŒ™ toggle (navbar far-right, or fixed top-right on the home page).
- **navbar.css** â€” rewritten on theme variables.
- All 11 page stylesheets slimmed to page-specific rules; every page loads `base.css â†’ navbar.css â†’ page.css`.
- **grid.js** â€” week-grid cells use theme classes (`cell-white`/`secondary`/`black`) instead of inline background colors.
- **colorGoodAndBadTimes.js** â€” reset uses `var(--cell-â€¦)` so highlights work in both themes.
- **index.html** â€” hardcoded `themeToggle` button; **home.css** â€” dark-mode `select` override (fixes light-on-light dropdowns).

## 8. Dark-mode text/border/line contrast
- **base.css** â€” dark-mode `.dragger`/`.sisterDragger` text forced black (pastel backgrounds stay light).
- **assignCourses.css** â€” left course-listing column (`#nameDragTable td:first-child`) black text in dark.
- **Dark grid lines** â€” `--grid-line-light` token; `#nameDragTable`, `#dayTable`, `.table-bordered` borders go light in dark mode (assignCourses fix uses `!important` to beat the inline `td` style).
- **createGraph.js** â€” Chart.js now theme-aware (datalabels/ticks/gridlines); redraws on the new `themechange` event.

## 9. Final fixes
- **assignCourses grid lines not showing** â€” root cause was an inline `td.style.border` from `assignCoursesBuild.js`; added `!important` to the dark override.
- **weekGrid menu buttons** â€” `#inputMenu` centered via auto margins.
- **`switchSingleAndDoubleClasses`** â€” `hasChildNodes()` always true on the week grid (counter `<div>`), causing false "occupied" errors; new `isCellOccupied()` only counts real draggers; also added occupancy checks + a null-guard to both conversion branches.
- **TYTable** â€” misaligned right border fixed with `border-collapse: separate; border-spacing: 0` (rounded frame aligns with cell borders).

## 10. Visual cleanup (2026-09-07)
- **Navbar hover** â€” bright red hover â†’ new `--nav-hover` token (soft warm-gray light / muted neutral dark) in `base.css`; `navbar.css` uses it.
- **Border tokens** â€” `--table-border` `#4a6bb5` â†’ `#d0d0d6` (dark `#3a3c46`); `--grid-border` `slategray` â†’ `#b9bcc6` (dark `#454857`). Hard-coded borders in `spreadsheet.css` (`#000000`) and `scheduleIndividuals.css` (`.table-bordered` `#ddd`) now use theme tokens.
- **Dragger colors** â€” `colorDraggers.js` sends random `hsl(h,100%,80%)` pastels for a deterministic 8-color muted `COURSE_COLORS` palette via `getCourseColor(index)`, so colors stay stable across reloads and match sister draggers on both scheduling views.
- **vw font sizing** â€” all 72 `font-size: Nvw` rules (9 CSS files + inline `assignCourses.html`) converted to `clamp(min, Nvw, max)` so text still scales but never becomes unreadable. Lookup: `0.7â†’clamp(9px,â€¦,13px)`, `0.8â†’(10,14)`, `0.9â†’(11,15)`, `1â†’(12,17)`, `1.1â†’(13,18)`, `1.2â†’(14,20)`, `1.5â†’(16,24)`, `2â†’(18,28)`.
- **Accent unification** â€” action buttons on Faculty/Courses/Survey/Assign pages (previously `--danger`/blue) now use amber `--accent` with new `--accent-fg` token; red stays only for destructive actions (`#killButton`, delete/trash).
- **TYTable frame gap (real fix)** â€” the "This Semester's Courses" table showed a gap between the last column and the 2px frame on the right, looking like an extra empty column. Root cause: `showThisSemesterCourses()` set `#TYTable` to `display: block` (`schedFillClasses.js`), which turns the `<table>` into a block border box whose rows/cells become an anonymous auto-width inner table that does NOT stretch to fill â€” the last column stopped ~60px short of the frame. Removed the `display: block` line so the table keeps normal `table` display and columns fill the frame. Verified headlessly: last column reached `x=1421` vs frame inner edge `x=1421` (was `x=1363` before). Also reworked the cell borders â€” `#TYTable`/`#nonClassroomTable` cells drop the per-cell `th/td` border and internal gridlines render only from seams (`th + th`, `td + td`, `tr + tr`), using `--grid-border` so they stay visible (soft gray in light, muted in dark) with the rounded frame as the only outer border.

## 11. Backup page redesign (2026-09-07)
- **backup.html** rewritten with clean, valid structure. The old page relied on Bootstrap grid classes (`col-md-6`, `col-sm-12`, â€¦) that were never loaded, so its columns never split and everything stacked with inline styles.
- **New layout** â€” centered title + intro, then a two-up dashboard grid of action cards:
  - **Backup All Data** (amber primary button, `downloadAllFiles()`)
  - **Restore All Data** (`#loadSpreadsheetButton` with "New!" pill + `#loadFilesButton`)
  - Full-width **Export Lists to CSV** card (`courses2CSV()` / `fac2CSV()`)
  - A red-themed **Danger Zone** section at the bottom, replacing the old `margin-top:40%` "nuclear option"
- **All IDs/onclick handlers preserved** (`downloadAllFiles`, `nuke`, `courses2CSV`, `fac2CSV`, the three modals and their inputs/buttons/selects), so `backup.js` / `backupSpreadsheet.js` wiring is untouched â€” verified by grep: all 19 JS-referenced IDs present.
- **backup.css** rewritten on theme tokens â€” cards with soft borders/radius, `.button` softened (no heavy shadow), file inputs become neutral outlined controls with an amber file-selector pill, modal boxes get radius + shadow, `#killButton` and the housekeeping button share the danger red.
- **Dead markup removed** â€” stray `</a>`, empty `<script>`/`<html>` fragments, `#keys`, unused `#facTable`/`#CFCTable`/`#filecontents` containers, trailing-space attributes.
- Verified headlessly: no JS exceptions on load; DOM contains all cards/modals; pixel scan shows two side-by-side top cards, a full-width CSV card, and the navbar + danger zone rendering in light mode.
- **Danger Zone removed** â€” deleted the `danger-zone` section (`#killButton`, housekeeping buttons) and the `houseKeepingModal` dialog from `backup.html`, plus their styles from `backup.css` and the `houseKeeping()`/`nuke()` functions, listener wiring, and `houseKeepingModal` references from `backup.js` (removed `#killButton` from the shared base.css button selector too). Verified the rendered DOM has zero danger-zone/housekeeping elements and no JS exceptions on load.

## 12. Weekly grid per-name colors (2026-09-07)
- **Weekly Grid draggers are now colored by faculty NAME, not by course index.** Previously `colorWeekDraggers()` used `getCourseColor(i)` (the course's position within a professor's list), so the same hues repeated across every professor and the many names on the whole-department grid were hard to tell apart.
- **`colorDraggers.js`** â€” added `computeWeekGridNameColors(facultyArray)`: sorts the faculty alphabetically and assigns each name one muted color via golden-angle hue spacing (`hsl((rank * 137.508) % 360, 45%, 78%)`), which maximizes hue separation for any number of names and is deterministic across reloads. `colorWeekDraggers(personData)` now uses the person's name color for all of their draggers (sisters keep the matching color + 0.5 opacity). Also added `buildFacultyColorKey(facultyArray)` which renders an alphabetized nameâ†”color chip legend into `#facultyColorKey`.
- **`weekFillClasses.js`** â€” `showIndividualClasses()` now calls `computeWeekGridNameColors(CFC)` and `buildFacultyColorKey(CFC)` before building draggers.
- **`weekGrid.html`** â€” added the `<div id="facultyColorKey">` legend container (between the existing cell-color note and the unscheduled row).
- **`weekGrid.css`** â€” styled the legend (`#facultyColorKey`, `.facKey`, `.facKeySwatch`, `.facKeyLabel`) with theme tokens so it works in light and dark mode.
- Individual-schedule view is unchanged (it still colors courses per course index for one professor).
- Verified headlessly with the real `colorDraggers.js`: 5 test faculty â†’ 5 distinct colors (0 duplicates), legend shows 5 alphabetical chips and correctly omits a faculty member with no courses. Existing pre-semester `currentStore` errors on page load are unrelated/pre-existing.
- **Name color key removed** â€” the `#facultyColorKey` legend row above the weekly grid was deleted (`weekGrid.html` div, `buildFacultyColorKey()` in `colorDraggers.js`, its call in `weekFillClasses.js`, and the legend CSS in `weekGrid.css`). The per-name dragger coloring itself is unchanged â€” the grid still gives each faculty member a distinct color.

## 14. Dark-mode sister dragger text fix (2026-09-07)
- **Fix on `scheduleIndividuals.html` (and week grid): the second dragger of a double/twice-a-week class was unreadable in dark mode.** The sister dragger's `opacity: 0.5` dimmed both its light pastel background and its forced-black text; over a dark `cell-secondary` cell this dropped text/bg contrast to ~2.5:1. (In light mode the underlying cell is light, so it stayed readable.)
- **Reproduced with the real code path** (grid.js + schedFillClasses.js + colorDraggers.js, stubbed store, dark theme): sister resolved to `bg=rgb(237,217,171) color=rgb(17,17,17) opacity=0.5` in the second cell (`cell-secondary` = `rgb(38,42,51)` in dark).
- **Fix:** `base.css` â€” added a dark-mode override `[data-theme="dark"] .sisterDragger, [data-theme="dark"] .labSister { opacity: 1 !important; }`. The `!important` beats the inline `style.opacity`, so in dark mode the sister keeps its solid pastel background and its black text stays legible (~10:1). Light mode is unchanged (opacity 0.5 preserved for the ghost look), and the main dragger is unaffected (it was already full opacity).

## 15. Clear schedule tables when "Select Faculty Name" is chosen (2026-09-07)
- **`scheduleIndividuals.html`: choosing "Select Faculty Name" left the last faculty member's courses on screen.** Root cause: `displayFacPrefs()` in `schedStart.js` unconditionally did `let index = fac.findIndex(...)` and then `fac[index].email` / `fac[index].currentCourses`. With the placeholder selected, `findIndex` returns `-1`, `fac[-1]` is `undefined`, and the `.email` access threw â€” aborting the function so the previously-selected person's `#TYTable` and `#daysTable` were never cleared.
- **Fix:** added an early guard at the top of `displayFacPrefs()` â€” if the dropdown value is `"Select Faculty Name"`, it clears `#TYTable` (its `innerHTML`), clears `#daysTable` (the individual-schedule grid), removes any `.dragger`/`.sisterDragger` elements, calls `resetDragnDropTableColors()`, hides the preferences panel, and `return`s early. Verified headlessly: with leftover rows/draggers present, BEFORE = `ty=true drag=1`, AFTER selecting the placeholder = `ty=false drag=0`.
- **Correction:** the first version also did `#daysTable.innerHTML = ""`, which destroyed the grid **skeleton** (headers, time labels) rather than just the data â€” so picking the placeholder wiped the grid entirely and returning to a person showed nothing (their cells were gone). Fixed so the guard removes only `.dragger`/`.sisterDragger` elements and clears the dynamic `#TYTable` rows, leaving the static grid frame intact (it is rebuilt by `grid.js`/`showIndividualClasses`). Verified 3-step: fill (grid exists, 2 draggers) â†’ placeholder (grid still exists, 0 draggers, TY cleared) â†’ re-select person (2 draggers re-fill).

## 16. Distinct gray for sister draggers in dark mode (2026-09-07)
- **In light mode the sister (second) dragger of a double class reads as a lighter gray font because it is dimmed to `opacity: 0.5`; that is the visual cue the cell holds the "second" class. Dark mode kept full opacity (to stay legible on the dark cell) and forced both main and sister text to the same near-black `#111`, so main and sister were indistinguishable.**
- **JS (`colorDraggers.js`):** added `draggerTextColor(el)` â€” returns `#808080` for a `.sisterDragger` in dark mode, else `#111` â€” and `applyDraggerText(el)` uses it. Applied in both `colorDraggers()` (weekly-1/-2) and `colorWeekDraggers()`.
- **CSS (`base.css`):** split the dark-mode text rule so `.dragger` â†’ `#111` but `.sisterDragger`/`.labSister` â†’ `#808080`.
- **Creation-time (`schedFillClasses.js`, `weekFillClasses.js`):** since `cloneNode` copies the main's `#111`, restyle the sister's color via `draggerTextColor()` right after it's placed, so the gray is set even before `colorDraggers()` runs.
- Verified (real `colorDraggers.js` + CSS): dark mode â†’ MAIN `rgb(17,17,17)` vs SISTER `rgb(128,128,128)` @opacity 1 (distinct gray, readable); light mode â†’ main & sister `rgb(17,17,17)` @opacity 0.5 (unchanged).
- **Follow-up hardening (was still showing on the user's cached CSS):** the fix is now enforced at the source too. `colorDraggers.js` gained `isDarkMode()` (reads `<html data-theme>`) and `sisterOpacity()` (returns `"1"` in dark mode, `"0.5"` otherwise), and all three inline `opacity = "0.5"` sister assignments (colorDraggers weekly-1/-2 and colorWeekDraggers) now use `sisterOpacity()`. So even a stale/cached `base.css` cannot leave the sister dimmed in dark mode â€” the inline style itself is correct. Verified headlessly with the real `theme.js` + `colorDraggers.js` in dark mode: sister inline & computed opacity both resolve to `1`.
- **Third pass â€” make the font color explicit and cache-proof:** added `applyDraggerText(el)` which sets `el.style.color = "#111"` inline, and wired it onto every main dragger and sister dragger in `colorDraggers()` (weekly-1/-2) and `colorWeekDraggers()`. Because the background is always a light pastel, dark text must be forced; setting it inline means no stale/cached stylesheet can strip the `.dragger`/`.sisterDragger` text color and leave dark-on-dark. Reproduced with the real `grid.js` + `schedFillClasses.js` + `colorDraggers.js` in dark mode for both a single class (N=1) and two classes (N=2): the sister resolves to a pastel `background-color` with explicit `color=rgb(17,17,17)` at `opacity=1` in both cases â€” readable.
- **Browsing-copy note:** `J:\Javascript\xanoSched` is a stale copy from 2023 with none of these fixes (old `getRandomColor()`, hard-coded `opacity:"0.5"`, no dark text rule), which matches the "black font on black in dark mode" symptom exactly. The live/edited app is `J:\Schedulator2017\app`. If changes still don't appear, hard-refresh (Ctrl+F5 / Cmd+Shift+R) to bypass cached `colorDraggers.js`/`base.css`.
- **Fourth pass â€” paint the sister at creation time (the real guarantee):** the underlying issue is that the sister's background was only ever applied by `colorDraggers()` / `colorWeekDraggers()`, which iterate over live `getElementsByClassName("dragger")` collections and derive each course's list index from the dragger id (`id.split(".")[1]`) â€” that loop is fragile (it can throw on a dragger whose id lacks a `.index`, which aborts the loop and leaves that course's sister uncolored). Per the user's exact request, `createDragger()` in both `schedFillClasses.js` (individual schedules) and `weekFillClasses.js` (week grid) now colors the **main** dragger inline (`getCourseColor(arrayNumber)`, dark text `#111`) immediately, *before* cloning the sister. Since `cloneNode(true)` copies inline styles, the sister inherits the same pastel background + dark text at the same moment the main is drawn â€” so it can never be left black-on-black in dark mode, independent of `colorDraggers()`' ordering/index logic. Verified headlessly: a main + cloned sister resolve to `bg=rgb(237,217,171) color=rgb(17,17,17)` on both.

## 13. Weekly grid drag highlight colors reinstated (2026-09-07)
- **Week grid cell-color legend works again during drags.** The `#colorCode` legend (yellow = professor's name already in the cell, green = desired times, blue = undesired times, red = duplicate names) was being displayed but the code that applied the colors was disabled: `checkForDuplicates()` (yellow) was commented out in `drag()`, and `highlightDuplicateDraggers()` (red) was defined but never called.
- **`weekDragAndDrop.js`** â€” `drag()` now does a fresh `resetDragnDropTableColors()` and then re-applies the full legend in priority order: `colorGoodAndBadTimes()` (green/blue from survey prefs), `checkForDuplicates()` (yellow â€” cells already holding the dragged professor's name), `highlightDuplicateDraggers("dayTable")` (red â€” cells containing duplicate names). Red wins where it applies, matching the legend. Also wired `highlightDuplicateDraggers("dayTable")` into `drop()` and `unschedDrop()` after each successful move so the red-duplicate state stays current.
- Verified: edited files pass `node --check`; headless weekGrid load shows no new JS errors (only the pre-existing no-semester `currentStore` ones).

## 17. Spreadsheet load now merges faculty and courses instead of overwriting (2026-09-08)
- **`backup.html` was loading `backupSpreadsheet.js` without `papaparse.js`, so every spreadsheet load died with `Papa is not defined`** â€” the page only worked because the old revision (pre-#11 redesign) happened to include it. Re-added `<script src="../js/papaparse.js">` before `backup.js`.
- **`backupSpreadsheet.js`** â€” reworked the load pipeline to merge instead of replace:
  - **Faculty:** each row's `Faculty First`/`Faculty Last` is gathered (keyed case-insensitively). `addCurrentCoursesToFaculty()` now *adds* any name not already in the faculty list (with `status:""`, `available:true`) and, for names already entered, only refreshes `currentCourses` and back-fills a missing email â€” the person's other fields (status, availability, notes) are untouched. No duplicates.
  - **Courses:** `updateCourseCounts()` now *adds* any course number not already in the courses list (uppercased, section count taken from the spreadsheet via `countCourses()`), updates section counts for courses already there, and leaves courses absent from the file alone.
  - **Day/time parsing:** each assigned class gets `days` (e.g. `M/TH`), `time` (block string from `classBlocks()`, e.g. `Block 1: 8:30 AM-9:45 AM`), `method`, and `perWeek` (2 when `days` contains `/`, else 1). Falls back to the registrar's own `Time Block` column when the start time isn't a standard block (e.g. Wed Block A/B).
- **`ssSemesterData()`** â€” uses `openSemesterStore(newSem)` instead of a raw `localforage.createInstance`, consistent with the rest of the app.
- Verified headlessly end-to-end (real Chrome, real `papaparse.js`, real sample data): existing faculty matched and updated (no duplicate), 2 new faculty added with parsed classes, existing courses kept with count refreshed, 5 new courses added with sections from the file, and zero JS exceptions.

## 18. index.html "new semester" crash â€” duplicate global declarations (2026-09-08)
- **`index.js:1 Uncaught SyntaxError: Identifier 'currStore' has already been declared`** â€” when `currentStorage.js` (which declares `let currentStore, currStore;`) was added to `index.html`, `index.js`'s own top-level `let currStore, currentStore;` became a redeclaration. A parse-time SyntaxError kills the *entire* script, so none of its functions existed: hence `storeData is not defined` and the Select Semester button silently doing nothing.
- **Fix:** removed the duplicated `let currStore, currentStore;` from the top of `index.js` â€” the globals now come from `currentStorage.js`, which loads first on every page (consistent with the other 10 pages). `index.js`'s function-local `let oldStoreInstance, currentStore;` shadow in `setNewStore()` was kept (intentional).
- Verified headlessly: `typeof storeData === "function"`, dropdowns pre-populate from the saved semester (`EHS|Spring|2027`), `#currentSemester` shows "Current semester: EHS Spring 2027", and clicking Select Semester navigates to `weekGrid.html` with zero exceptions from index.html.
- Note: the `Unsafe attempt to load URL file:///â€¦ from frame with URL file:///â€¦` console line is a Chromium `file:`-origin warning, not a JS error; it did not reproduce in headless Chrome and does not block navigation (the backup.html E2E navigated fileâ†’file fine). Now that the underlying `Papa is not defined` and duplicate-declaration crashes are gone, nothing on either page throws.

## 19. Department switching no longer shows the previous department's data (2026-10-16)
- **Root cause:** every page resolves the active semester from the persisted `currentStore` key, but `ssSemesterData()` (Backup â†’ â€œLoad Data from Schedulator Spreadsheetâ€) repointed the in-memory `currentStore` at the newly-selected department *without* saving that key. Loading a spreadsheet for a different department therefore wrote the data to the right database, but the page it navigated to (`courses.html`) still read the old key and showed the previous department.
- **`currentStorage.js`** now has one `switchCurrentStore(name)` helper that saves the `currentStore` key and then opens that store, keeping the persisted key, the `currentStore`/`currStore` globals, the navbar label and the `storeReady` event in lock-step (`setCurrentStore()` was refactored on top of `openCurrentStore()`).
- **`backupSpreadsheet.js`** â€” `ssSemesterData()` is now async and calls `switchCurrentStore(newSem)`, so selecting a department/semester there actually switches the app to it and the following pages show that department.
- **`index.js`** â€” the selected semester is persisted *before* the loading animation starts (previously it was written after the copy work, so a page restored/navigated early could still read the old key), and the animation `counter` is reset per switch.
- Verified headlessly (real Chrome + real localforage): loading an AAO spreadsheet while BUS was current now lands on `courses.html` showing AAO (key `AAO Fall 2026`); the normal index switch flow still switches both ways with no leakage across faculty/courses/weekGrid/assignCourses/scheduleIndividuals/spreadsheet/report.

## 20. Removed the artificial "changing semester" delay on index.html (2026-10-16)
- **The loading modal was a fixed 1.5s Ã— 5-message animation (~6s) that ran after all the store work had already finished**, so every department/semester switch was needlessly slow.
- **`index.js`** â€” deleted `messages`, `counter`, `loadingModal`, `modalMessage` and the `changeDisplay()` animation. `setNewStore()` now navigates straight to `faculty.html` as soon as the copy/key-save work is awaited, so navigation is tied to the real work rather than a timer. (Navigation happens once, at the end of the confirmed branch, instead of the old mid-branch calls.)
- **`index.html`** â€” removed the now-unused `#loadingModal` dialog.
- Verified headlessly: switching BUSâ†’AAO and the fresh-install path both land on `faculty.html` in ~110ms (was ~6s), with the correct `currentStore` key and no data leakage.

## 21. Fixed the three high-priority bugs from the full code sweep (2026-10-17)
- **`coursesCRUD.js` â€” Delete Course did nothing.** `deleteCourse()` called `confirmDelete.showModal()` twice (:95 and again at :104); the second call throws `InvalidStateError`, aborting before the `deleteYes` click handler was attached. Removed the duplicate `showModal()`, and corrected the listener guard to mark `deleteYes` (was marking `confirmYes`, so the guard never became true and the handler was re-added every call).
- **`assignCoursesDND.js` â€” dropping a class onto another class threw.** In `drop()`, the "dropped onto a dragger" branch appended `document.getElementById(item)` before `item` was read from the dataTransfer (`var`-hoisting made it `undefined` â†’ `appendChild(null)`). Now `item` is read first, and the element is appended to `target` (the drop box) rather than `ev.target` (the dragger under the cursor).
- **`surveyParse.js` â€” Full-Time summer preference was always lost.** The `else { FTSummer = "N/A"; }` inside the heading loop reset the column index on every non-matching heading, so `FTSummer` ended as `"N/A"` unless that column was last. Moved the `"N/A"` default before the loop and dropped the `else`.
- Verified headlessly (real Chrome + localforage): deleting a course now opens the confirm dialog, attaches the Yes handler, and removes the course (2â†’1, no errors); a synthetic drop onto another dragger no longer throws and leaves the item in the box; and a survey whose Full-Time-summer column is not last now captures its value ("2") instead of `"N/A"`.

## 22. Deleting a course now un-assigns it from faculty (2026-10-17)
- **Bug:** deleting a course only removed it from the `courses` list. Any faculty member assigned to it kept the course in their `currentCourses`, so it reappeared as an unscheduled class in their schedule / on the report. The existing `killZeroSections(courseNum)` helper (used when a course's section count is set to 0) already strips a course from every faculty member, but `deleteCourse()` never called it.
- **`coursesCRUD.js`** â€” `deleteCourse()` now captures the deleted course's `num` and calls `killZeroSections(deletedNum)` after saving, so the course is removed from all faculty `currentCourses`.
- Also fixed a latent stale-closure bug: the confirm handler was attached once via `addEventListener` and closed over the *first* selection, so a second delete reused the first course's index. It now assigns `deleteYes.onclick` per call (no stacking, always the current selection) and parses the select index with `parseInt`.
- Verified headlessly: with one faculty member assigned BUS-101 and BUS-102, deleting BUS-101 leaves `courses:[BUS-102]` / `faculty:[BUS-102]`, and deleting BUS-102 leaves both empty â€” no errors.

## 23. Week Grid: moving a dragger no longer says "Already occupied." (2026-10-17)
- **Bug:** in the whole-department Week Grid (`weekDragAndDrop.js`), `drop()` blocked any target cell that already contained a dragger (`if (checkIfOccupied && parentID !== tId)`), so moving a dragger onto a time slot that already held another professor's class showed "Already occupied." and the move was rejected.
- The Week Grid intentionally allows several names in one time slot â€” that is normal for a whole-department schedule â€” and duplicate names are highlighted red by `highlightDuplicateDraggers()` rather than blocked. (The older reference copy had this occupancy check commented out; re-enabling it regressed moving.)
- **`weekDragAndDrop.js`** â€” removed the occupancy block so a slot holding another name still accepts a moved dragger.
- Verified headlessly: dropping a dragger onto a slot that already held another name now produces no toast, the dragger moves, and the faculty record's `time`/`days` are updated. (The per-professor Individual Schedule still keeps its occupancy guard, which is correct there.)

## 24. Fixed the Medium-severity bugs from the full code sweep (2026-10-17)
- **`courses.js`** â€” `getCurrentTotalSections()` built `newSemData` without `registrarMaxPerTimePeriod`, so `normalizeSemesterData` reset the user's target to 5 on every Courses-page load. Now carried through.
- **`schedStart.js`** â€” `showFacPrefsData()` had a debug `console.log` that dereferenced `facPrefsData[prefIndex]` even when `prefIndex === -1`, throwing for any professor without a survey row (and skipping `colorGoodAndBadTimes`). Removed it and guarded the fallback `findIndex` against names without a comma.
- **`schedDragAndDrop.js` / `weekDragAndDrop.js`** â€” (a) `currentDays` is now coerced to `""`, so a class with no saved days no longer throws on `currentDays.includes("/")`; (b) the dragger is appended to the target only *after* every placement/sister check passes, so a rejected drop can no longer leave the class visually moved but unsaved (was appended before the sister validation).
- **`facEditTable.js`** â€” the Status cell's dropdown hardcoded `"FT"`, so clicking a `PT` cell and clicking away silently changed it to FT. It now starts on the cell's current status.
- **`spreadsheetSortSchedule.js`** â€” `firstBy(function(v1,v2){ return v1.name - v2.name; })` subtracted strings (`NaN`), so `thenBy` treated every comparison as a tie and the name sort never applied. Replaced with `firstBy("name")`.
- **`parseCSV.js`** â€” faculty-CSV header matching is now case-insensitive/space-insensitive (so `"Last Name"`/`"Email"` work), and the `dataList[i].email.includes('<')` sanitising step is guarded against a missing email column (previously a TypeError that aborted the load).
- **`report.js`, `surveyParse.js`, `survey.js`** â€” guarded the `name.split(", ")[1][0]` short-name derivation against blank/malformed preference names (was an uncaught TypeError in `findIndex`/`map`).
- **`colorDraggers.js`** â€” `colorWeekDraggers()` tested the sister id *string* (always truthy) and then dereferenced a possibly-null element; it now guards the element. Also `colorDraggers()` derived `sDragID` from a different collection and never cleared it, so a dragger with no sister could recolor the previous dragger's sister â€” now derived from the current dragger each iteration.
- **`assignCoursesDND.js`** â€” the holding-pen cleanup loop spliced while iterating forwards (skipping entries); now iterates backwards.
- **`backup.js`** â€” `downloadObjectAsCSV()` threw `Object.keys(obj[0])` when the semester had no courses; now guards the empty case.
- Verified headlessly (real Chrome + localforage): `registrarMaxPerTimePeriod` survives a Courses load; `parseFacCSVContent` parses `"Last Name,First Name,Email,Status,Available"`; `firstBy("name")` sorts correctly; `downloadObjectAsCSV([])` no longer throws; Report and Survey load with a blank preference name without errors; `colorWeekDraggers` runs for a weekly-1 class with no sister; and a normal Week Grid drag still moves the class and saves its new time.

## 25. Low sweep #1 â€” backup.js robustness (2026-10-17)
- **`backup.js` threw an uncaught `TypeError` on `spreadsheet.html`.** The file is loaded there for `tableToCSV`, but its top-level code assigned `csvModalButton.onclick` while that element (and the other backup-modal elements) don't exist on that page. Wrapped each modal-button handler in an existence check, so the script no longer throws on pages without the backup modals (and the `window.onclick` backdrop-close is likewise guarded).
- **Duplicate `csvModalButton.onclick`** (assigned at :12 with `event.preventDefault()` and again at :29 without it). The second overwrote the first. Not a functional bug (the element is `<button type="button">`, so `preventDefault()` was unnecessary), but the dead first assignment was removed.
- **Premature "Files saved." toast** â€” `loadJSONFilesAndSaveInCurrentStore()` showed the toast immediately after *starting* the async `FileReader` reads, and an invalid-JSON file threw unhandled yet still reported success. It now counts completions and only reports once every file has actually been read and saved, reporting how many (if any) failed.
- **`downloadAllFiles()` read the global `currentStore` before its `if (currStore)` guard** (a redundant debug `getItem('semesterData')`), throwing when no semester was current. Removed.
- Verified headlessly: `spreadsheet.html` loads with no error from `backup.js` and `tableToCSV` is defined; `backup.html` still opens its modals via the buttons; and `downloadAllFiles()` no longer throws when no semester is selected.

## 26. Low sweep #3 â€” declared the implicit globals (2026-10-17)
- **Not a functional bug:** no app file uses `"use strict"` (only the vendored libs do), so these undeclared assignments never threw, and each one is function-local â€” no cross-file interference. They are a robustness issue though: they leak onto `window` and would break under strict mode / ES modules.
- Declared each in its proper scope: `faculty.js` (`currentCourses`), `facEditTable.js` (`setEditableCells` â†’ proper function declaration), `report.js` (`facStatus`, loop counter `c`), `parseTime.js` (`dcDrop`), `colorDraggers.js` (`nameIndex`, `personData`), `colorGoodAndBadTimes.js` (`fPrefsIndex`), `assignCoursesBuild.js` (`nameDivID`, `pColor`), `rightClick.js` (`firstDay`, `firstTime`), `parseCSV.js` (`dataList`).
- Verified headlessly: `faculty.html`, `report.html`, `weekGrid.html`, `assignCourses.html`, `scheduleIndividuals.html`, `courses.html`, `spreadsheet.html` all load with no exceptions, and `setEditableCells` is now a real function.
- The sweep also missed the same class of globals in `schedDragAndDrop.js` / `weekDragAndDrop.js`; fixed in the follow-up below (entry 27).

## 27. Low sweep #3 follow-up â€” declared the remaining drag/drop globals (2026-10-17)
- **`schedDragAndDrop.js`** `drop()` â€” declared `nameIndex`, `currentNum`, `currentTime`, `currentDays`, `newDays`, `firstDay`, `secondDay`.
- **`weekDragAndDrop.js`** `drop()` â€” declared `nameIndex`, `currentNum`, `currentTime`, `currentDays`, `currentMethod`, `newDays`, `firstDay`, `secondDay` (`currentMethod` was also undeclared here and was not in the original list).
- Verified headlessly: `weekGrid.html` and `scheduleIndividuals.html` load with no exceptions; none of those names appear on `window` before or after a drop; and a Week Grid drag still moves the class and saves its new time.

## 28. Low sweep #4 â€” duplicate dropdown listeners and duplicate row ids (2026-10-17)
- **`courseEditDropdowns.js`** â€” each of the four editable cells (Division, Location, Method, Semester) attached *two identical* `click` listeners to the `<select>` it creates, so choosing a value called `saveData()` twice. Removed the duplicate from each, leaving one handler.
- **`courseEditTable.js`** â€” the per-row Sections `<select>` was given `id="sectionsCount"`, so every row shared the same id (invalid HTML; `getElementById` would only ever return the first). Nothing in the app, CSS or HTML referenced that id (or the `sectionsTotal` class), so the unused id assignment was removed.
- Verified headlessly: `courses.html` loads with no exceptions; no element carries `id="sectionsCount"`; and a single dropdown click now calls `saveData()` exactly once (was twice).

## 29. Low sweep #5 â€” "marking unavailable wipes currentCourses" reviewed: intended, no change (2026-10-17)
- `faculty.js` `saveData()` sets `currentCourses = []` for any faculty member whose `available` is not true, so un-checking **Available** removes every class that person was scheduled for (num, days and time). This is the intended behavior: an unavailable professor should be taken off the schedule entirely.
- Confirmed the live path is the checkbox `change` handler in `facEditTable.js` `generateTable()` (the second handler in `editData()` is dead code â€” `editData` is never called).
- Verified headlessly: a professor scheduled for `BUS-101` (M, Block 1: 8:30â€“9:45 AM) goes to `available:false` / `currentCourses:[]` after un-checking Available, with no errors.

## 30. Removed the dead `editData()` function from facEditTable.js (2026-10-17)
- `editData(index, data)` (facEditTable.js) was a leftover "simulated ... for testing" function that was never referenced anywhere in the JS or HTML. It also contained a *second* availability-checkbox `change` handler and several `saveData()` calls with no argument â€” all unreachable.
- Deleted it. Verified headlessly: `faculty.html` loads with no exceptions, `typeof editData` is now `undefined`, and un-checking Available still persists `available:false` / `currentCourses:[]` (the live handler in `generateTable()` is unaffected).

## 31. Low sweep #6 â€” dead/orphan cleanup and small fixes (2026-10-17)
- **Deleted orphan pages** `testHome.html` and `facultySurvey.html` â€” neither is linked from anywhere, and both reference JS that doesn't exist (`testIndex.js`, `facultySurvey.js`).
- **Deleted `app/js/localforage.min.js`** â€” referenced by no page (every page loads `localforage.js`). (The earlier sweep called it "empty"; it was actually 678 KB, just unused.)
- **`cfcSortAndClean.js`** â€” removed the dead `cleanCFC()` (only referenced from a commented-out line). `sortCFCAndClean()` is still used by `schedFillClasses.js`, so it stays.
- **`parseBlockTime.js`** â€” removed a misplaced `case "12:15 PM"` from the non-Wednesday branch (that time is Wednesday-only and is handled in the Wednesday branch).
- **`parseTime.js`** â€” fixed the AM/PM-less pattern `"M/TH 1:00-2:15"` â†’ `"M/TH 1:00 PM-2:15 PM"`, and the `"Tues 5:30-6:45"` typo â†’ `"Tue 5:30-6:45"` (the survey format is "Tue", so the Tue 5:30â€“6:45 single-class preference was never parsed).
- **`createGraph.js`** â€” chart x-axis label `'5:00'` â†’ `'5:30'` to match the 5:30 row.
- **`weekTimeCount.js`** â€” dropped the never-assigned class names `"sisterDouble"` / `"sisterSingle"` from the dragger-count check.
- **`sortByProperty.js`** â€” guarded the comparator against a missing field (`(a[prop] || "").toLowerCase()`), so sorting no longer throws on a record without that property.
- **`assignCoursesBuild.js`** â€” removed the dead F12 handler (`if (e === 123)` compared a KeyboardEvent to a number, and `mainWindow` is undefined in the browser).
- Verified headlessly: `weekGrid.html`, `spreadsheet.html`, `scheduleIndividuals.html`, `assignCourses.html`, `faculty.html`, `courses.html` all load with no exceptions; `sortDataByProperty` tolerates a missing field; `cleanCFC` is gone.

## 32. Spreadsheet load now sorts Faculty and Courses (2026-10-19)
- Loading a registrar spreadsheet merged new courses/faculty into whatever was already in the semester but left them appended at the end, so the resulting lists (and the tables built from them) looked jumbled.
- **`backupSpreadsheet.js` `updateCourseCounts`** â€” sort the merged course list by `num` before saving: `mergedCourses.sort((a, b) => (a.num || "").localeCompare(b.num || ""))`.
- **`backupSpreadsheet.js` `addCurrentCoursesToFaculty`** â€” sort the faculty list by last name then first name before saving (same `localeCompare` pattern used in `setFacultyCourses`).
- Verified headlessly (real Chrome + localforage, `backup.html`): seeded unsorted courses `BUS-300, BUS-100, BUS-200` and faculty `Young/Zoe, Adams/Zed, Adams/Amy`, then ran the load flow with a new course `BUS-150` and new faculty `Zeta/New`; the saved courses came back `[BUS-100, BUS-150, BUS-200, BUS-300]` and faculty `[Adams,Amy; Adams,Zed; Young,Zoe; Zeta,New]`, with section counts intact.

## 33. faculty.html self-heals an out-of-order faculty list on load (2026-10-19)
- The old spreadsheet-load bug (entry 32) could leave names appended out of order at the end of the faculty list. `faculty.html` rendered the stored list as-is, so those names stayed stuck at the bottom.
- **`faculty.js`** â€” added `sortFacultyByName(fac)` (case-insensitive, last name then first name) and `isFacultyInOrder(fac, sortedFac)` (same objects, same sequence). The `DOMContentLoaded` handler now computes the sorted copy after loading `faculty`; if the order differs it saves the sorted list (`currentStore.setItem('faculty', ...)`) and renders that, otherwise it renders the existing list with **no write**.
- Verified headlessly (real Chrome + localforage, `faculty.html`, with an IndexedDB `put` counter injected at document-start): seeding `Young/Zoe, Adams/Zed, Adams/Amy, Miller/Bob` and reloading produced stored, rendered and dropdown order `Adams,Amy; Adams,Zed; Miller,Bob; Young,Zoe` with exactly one `faculty` write and no exceptions; seeding the already-sorted list produced **zero** writes, the same order, and no exceptions.

## 34. courses.html self-heals an out-of-order course list on load (2026-10-19)
- Same idea as entry 33, for courses: the spreadsheet-load bug could leave courses appended out of order, and `courses.html` rendered the stored list as-is.
- **`courses.js`** â€” added `sortCoursesByDivNum(courses)` (case-insensitive, division then course number) and `isCoursesInOrder(courses, sortedCourses)` (same objects, same sequence). `showAllCourses` now computes the sorted copy after loading `courses`; if the order differs it saves the sorted list (`currentStore.setItem('courses', ...)`) and renders that, otherwise it renders the existing list with **no write**.
- Note: the spreadsheet-load sort (entry 32) orders courses by `num` alone. The canonical order is now division-then-number, so this load-time check will also normalise anything that path left un-grouped by division.
- Verified headlessly (real Chrome + localforage, `courses.html`, with an IndexedDB `put` counter injected at document-start): seeding `ENG-100, BUS-300, BUS-100, BUS-200` and reloading produced stored, rendered and dropdown order `BUS-100; BUS-200; BUS-300; ENG-100` with exactly one `courses` write (plus the pre-existing `semesterData` write from `getCurrentTotalSections`) and no exceptions; seeding the already-sorted list produced **zero** `courses` writes, the same order, and no exceptions.

## 35. Spreadsheet load aligned to the same Div-then-Num course order (2026-10-19)
- The spreadsheet load (entry 32) sorted courses by `num` alone, while `courses.html` (entry 34) now enforces division-then-number. A multi-division spreadsheet would therefore be re-sorted (and saved once) on the next `courses.html` load. The two now share one comparator.
- **`schema.js`** â€” added the shared `sortCoursesByDivNum(courses)` (case-insensitive, division then course number) next to the other data-model helpers, so every page uses the same canonical order.
- **`courses.js`** â€” removed its local copy of `sortCoursesByDivNum` (now provided by schema.js); `isCoursesInOrder` stays.
- **`backupSpreadsheet.js` `updateCourseCounts`** â€” now calls `sortCoursesByDivNum(Object.values(byNum))` instead of the num-only sort.
- Verified headlessly (real Chrome + localforage): the helper is defined on `backup.html` and is division-primary (probe `[{div:'B',num:'A-100'},{div:'A',num:'B-100'}]` â†’ `A:B-100, B:A-100`); loading a spreadsheet into a semester holding `BUS-300, BUS-100, ENG-100` plus a new `BUS-200` produced `BUS-100, BUS-200, BUS-300, ENG-100`; loading `courses.html` on that semester made **zero** `courses` writes (previously it would have re-sorted and saved); and `courses.html` still self-heals an out-of-order list with one write.

## 36. "Add Name" silently dropped when the faculty list was empty â€” the store's normalisation was being lost (2026-10-19)
- Adding a name to an empty faculty list did nothing (the console showed `currentStore` errors). There were two separate faults.
- **Root cause â€” `openSemesterStore` lost its wrappers.** localforage overwrites an instance's methods with the raw driver methods as soon as the driver finishes initialising (`setDriver` â†’ `extendSelfWithDriver` â†’ `self._extend(driver)`). `openSemesterStore` installed its normalising `getItem`/`setItem` synchronously, so on first use they were silently replaced by the raw driver methods. The raw `getItem` returns `null` (not `[]`) for a key that was never written, so `addFaculty`'s `facList.push(...)` threw on `null` and the name was never saved. (A freshly-created store was still wrapped, which is why this only showed up on a store that had already been used once.)
  - Fixed by installing the wrappers inside `instance.ready().then(...)`, capturing the raw methods at that point. Before the driver is ready, localforage's own method stubs queue every call and route it through the wrappers once ready.
- **No semester selected.** With no `currentStore` (no semester chosen), `faculty.html`'s load handler and `addFaculty` dereferenced `undefined` and failed silently.
  - `faculty.js` now shows "No semester selected â€” choose a department, semester and year on the Home page first." instead of throwing; `facDeleteSelect.js` `addFaculty` does the same, and coerces a non-array faculty value to `[]`.
- Verified headlessly (real Chrome + localforage, served over HTTP so a real origin is used): on a brand-new semester the store is now wrapped (`getItem('faculty')` â†’ `[]`) and adding "Ada Lovelace" through the Add Name form saved it (`keys: ["faculty"]`); with no semester, both the load and the add show the message and nothing throws; and all ten pages (`index`, `faculty`, `courses`, `weekGrid`, `assignCourses`, `scheduleIndividuals`, `report`, `spreadsheet`, `survey`, `backup`) load with no exceptions and a wrapped store.

## 37. Weekly grid / individual grid: fixed, equal day columns; chart constrained to its cell (2026-10-19)
- **Symptom:** on `weekGrid.html` the five day columns were wildly unequal (measured 78â†’582 px at a 1280 viewport). One cell (W 2:30 PM) hosts the Chart.js canvas, and under CSS 2.1 auto table layout the chart wrapper's width became that column's min-content floor â€” while the responsive chart also sized to the column, a two-way lock. `scheduleIndividuals.html` showed the same auto-layout weakness (day columns 72â€“109 px).
- **`grid.js`** â€” `buildWeekGrid` now emits a `<colgroup>` (one `timeCol` + one `dayCol` per day) before the header row, so both grids share the column model.
- **`weekGrid.css` / `scheduleIndividuals.css`** â€” `table-layout: fixed` on `#dayTable`/`#daysTable`; `.timeCol` = 12%, each `.dayCol` = 17.6% (12 + 5 Ã— 17.6 = 100); `.dayCell { overflow: hidden; min-width: 0 }`. Removed the old `#dayTable td:first-child { width: 50px }` and `#dayTable td:not(:first-child) { width: auto }` rules (they targeted the wrong cells and are moot under fixed layout). Table widths (96% / 85%) are unchanged.
- **Chart kept in the W 2:30 cell but constrained (per request):** `#graphDiv` is `width: 100%; height: 150px; overflow: hidden`, and `#chartContainer` fills it (`width/height: 100%`); `createGraph.js` now sets `responsive: true, maintainAspectRatio: false` so the canvas fills the wrapper instead of the wrapper growing to the chart. The chart can no longer stretch its column.
- Verified headlessly (real Chrome + localforage, 1280-wide window, real Chart.js from CDN): on `weekGrid.html` the five day headers each measure **210.3 px** (spread **0.1 px**), `#dayTable` stays ~1196 px, `table-layout: fixed`, and `#graphDiv` = **204.3 px â‰¤** the `W 2:30 PM` cell's **210.3 px**; on `scheduleIndividuals.html` the five day headers each measure **111.5 px** (spread **0.0 px**). No exceptions on either page.

## 38. Narrower time column in both grids (2026-10-19)
- The first (time) column was 12% of the table â€” wider than its short labels (`8:30`, `(W12:15)`, â€¦) need. Narrowed it: `weekGrid.css` `#dayTable .timeCol` 12% â†’ **8%** (day columns 17.6% â†’ 18.4%); `scheduleIndividuals.css` `#daysTable .timeCol` 12% â†’ **10%** (day columns 17.6% â†’ 18%).
- The individual grid is much narrower (its own table is ~635 px), so 8% there (~51 px) clipped the two-line `(W9:00)` / `(W12:15)` labels; 10% (~63 px) fits them while still being narrower than the old 12%.
- Verified headlessly: `weekGrid.html` time column **95.6 px** (was ~143 px) with day columns 219.8 px each (spread 0.0); `scheduleIndividuals.html` time column **63.3 px** (was ~71 px) with day columns 114.0 px each (spread 0.0). No time-cell overflow on either page.

## 39. Time column narrowed to a 25px gutter (2026-10-19)
- Per request, the time column is now a fixed **25px** on both grids (`#dayTable .timeCol` / `#daysTable .timeCol` = `25px`; day columns `auto`, so the five days share the rest equally).
- The time labels are wider than 25px (`10:00` â‰ˆ 31px; the `(W9:00)` / `(W12:15)` sub-labels â‰ˆ 45px), so the first `th` in each row is now `overflow: hidden; white-space: nowrap` â€” the labels are clipped to the gutter rather than spilling over the Monday column.
- Verified headlessly: time column **25.0 px** on both; day columns equal (weekGrid 233.9 px each, scheduleIndividuals 121.7 px each, spread **0.0**); the time cells' computed `overflow` is `hidden`.
- Caveat: at 25px the time labels are truncated. If they should stay readable, either widen the column (~48px) or shrink the time-cell font.
## 40. Time column sized as a percentage that fits the labels on both grids (2026-10-23)
- The fixed `50px` gutter clipped the widest label `(W12:15)` (it needs 51â€“75px depending on the page's table width), so both grids now use a percentage of their own table.
- Measured the widest time label's `scrollWidth` headlessly at 640/700/800/900/1024/1100/1280/1440/1920/2560: `weekGrid` needs ~4â€“9% of its table, `scheduleIndividuals` ~8â€“17% (its table is only ~51% of the viewport, so it needs roughly twice the share).
- Set `#dayTable .timeCol` = **7%** and `#daysTable .timeCol` = **11%** (`auto` day columns share the rest). At the narrowest supported width (1024px viewport) these are 68px / 56.7px vs the 51px / 54px the labels need.
- Verified headlessly at 1024/1280/1440/1920: **zero** time-cell overflow on both pages, day columns equal (spread â‰¤ 0.1px), and the two-line `8:30 / (W9:00)` and `11:30 / (W12:15)` labels fully visible.

## 41. Courses: one row per course number, sections allowed as distinct numbers (2026-10-23)
- **Symptom:** `Add Course` pushed a new row unconditionally, so the same number could be added any number of times (e.g. two `COR-100` rows), which then split the section count and confused the spreadsheet export.
- The identity of a course is now its **full number**: `COR-100-01` and `COR-100-02` are different courses and both may be added, while a second `COR-100` (or a second `COR-100-01`) is rejected.
- **`schema.js`** â€” added `courseNumberKey()` (trim + upper-case, so `cor-100-01` matches `COR-100-01`), `findCourseNumberMatch(courses, num, ignoreIndex)` and `duplicateCourseNumberMessage(num)` (suggests adding a section number when the number has none).
- **`coursesCRUD.js`** â€” `addCourse()` trims/upper-cases the number, rejects a number that already exists with an error toast, and leaves the Add Course dialog open so it can be corrected. The created record stores the trimmed number.
- **`courseEditTable.js`** â€” the inline `Num` cell editor applies the same rule: editing a number into an existing one is reverted and toasts instead of creating a duplicate.
- Verified headlessly (real Chrome + localforage over HTTP): `COR-100` accepted, second `COR-100` rejected (list unchanged, dialog open), `COR-100-01` / `COR-100-02` / ` COR-100-03 ` accepted (trimmed), lowercase `cor-100-01` rejected, `BUS200` still rejected by the hyphen rule; inline edit `COR-100-01 â†’ COR-100-02` rejected and reverted, `â†’ COR-100-04` accepted. All ten pages still load with no exceptions.

## 42. Spreadsheet import: classBlocks time-parsing hardening (2026-10-25)
- **Symptom:** importing a Schedulator spreadsheet could put all instructors into one course and one time slot. Root cause was `classBlocks()` returning `undefined` when the `Start Time` value from the CSV didn't match any case (e.g. `"8:30"` without `" AM"`, which happens when Excel saves a CSV with time-formatted cells). Every `default:` branch only `console.log()`'d with no `return`, and there was no outer fallback. Schedulator2027's Time Block fallback already caught most of this, but there was a gap: if days were comma-separated (`"M, TH"`) instead of slash-separated (`"M/TH"`), `perWeek` was computed as 1, `classBlocks` returned a *wrong* non-empty block string (e.g. `"Block 1&2"` instead of `"Block 1"`), and the fallback never triggered because the return was truthy.
- **`parseBlockTime.js`:**
  - Added `normalizeTime(timeStr)` â€” when a time lacks AM/PM, the hour is used to guess (`8`â€“`11` = AM, `12`+`1`â€“`7` = PM), so `"8:30"` â†’ `"8:30 AM"` and `"1:00"` â†’ `"1:00 PM"`. Already-suffixed strings pass through unchanged.
  - `classBlocks` now calls `normalizeTime()` on `timePart` before the switch, and extracts the first day from multi-day strings (`"M/TH"` â†’ `"M"`, `"M, TH"` â†’ `"M"`) so the `day === "W"` check works for comma-separated input too.
  - All six `default:` branches now `return ""` (not `undefined`), so the Time Block fallback in `backupSpreadsheet.js` always fires for unknown formats.
  - Added `"7:00 PM"` cases to the once-a-week (non-Wed) and Wednesday blocks (maps to `Block 7&8` / `* Wed Block 9`).
  - Added a final `return ""` at the bottom of the function for any truly unhandled combination.
- **`backupSpreadsheet.js`:**
  - `setFacultyCourses` now normalises comma-separated days to slash format (`days.replace(/, ?/g, "/")`) *before* computing `perWeek`, so `"M, TH"` â†’ `"M/TH"` â†’ `perWeek=2` instead of `perWeek=1` (which gave the wrong block type and bypassed the fallback).
- Verified: both files pass `node --check`. The core merge logic (adding new faculty + courses, not wiping existing) was already correct from entry 17.

## 43. Rolling auto-backups + single-.json backup/restore on the Backup page (2026-10-27)
- **New feature:** every semester store now keeps its own rolling set of full-data snapshots â€” at most one every **30 minutes**, keeping the newest **5**.
- **`schema.js`** â€” snapshot engine (`AUTO_BACKUP_INTERVAL_MS` / `AUTO_BACKUP_MAX` / `AUTO_BACKUP_META_KEY`): `scheduleAutoBackup()` (called by `currentStorage.js`), `takeBackupSnapshot()`, `getAutoBackupList()`, `downloadBackupSnapshot()`, `backupAllDataNow()`, `restoreBackupSnapshot()`, `deleteBackupSnapshot()`, plus `backupDepartment()` / `backupStampFromIso()` / `backupFilename()`.
  - Snapshots live in the same localforage instance under `_autobackup:<ISO>` keys (so they survive reloads and stay per-department); `_autobackupMeta` holds `{ snapshots, lastCreated }`. Snapshot payload = `_type`, `_timestamp`, `_store` + the four `Schema.keys` records only.
  - Auto-backup is skipped for a store with no `courses` key yet; the slot is **claimed** in `lastCreated` before reading data, plus an in-page `autoBackupInFlight` lock, so a page that resolves its store twice (courses.js calls `setCurrentStore()` as well) or two tabs loading together don't duplicate a snapshot.
  - Downloaded filenames are zero-padded and per-department: `CORbackup 10-23-26 14-30.json`, `EHSbackup 11-09-26 09-05.json`.
- **`currentStorage.js`** â€” `openCurrentStore()` fires `scheduleAutoBackup()` and starts one 30-minute `setInterval` per page, so a tab left open all day still snapshots.
- **Backup page** â€” new **Auto-Backups (Last 5)** card listing each snapshot (department + stamp) with `Download .json` / `Restore` / `Delete`; **Backup All Data** now takes a snapshot and downloads it as one timestamped `.json` (replacing the four `.txt` files); **Restore From Backup** dialog lists the saved snapshots as radios *and* accepts an uploaded `.json`, with a Yes/No confirm before overwriting, then returns to `courses.html`; **Export Lists to CSV** and **Restore from Spreadsheet** are unchanged. The old multi-file `.txt` upload modal was removed.
- Toast: `COR auto-backup saved.` for automatic snapshots; `COR backup saved and downloaded.` for the manual button.
- Verified headlessly (real Chrome + localforage over HTTP at 1280Ã—900): first page load creates exactly one snapshot with a `COR auto-backup saved.` toast; filename/stamp formatting padded and per-department; a second check inside 30 minutes adds nothing; 8 rapid snapshots leave exactly 5 (list and keys); download triggers `CORbackup 10-27-26 21-40.json`; restore puts the snapshot's data back; the page renders exactly 5 rows (a double-render race was found and fixed with render tokens) and the restore dialog lists 5 radios with the newest preselected; a manual backup persists across a reload; COR and EHS keep separate histories and filenames; delete removes the snapshot and its key; uploading a `.json` restores it through the dialog; the 30-minute timer is installed; and all ten pages load with no exceptions.

## 44. Restore guard: warn before loading another department's / semester's backup (2026-10-27)
- **Symptom/risk:** a `.json` downloaded from one department (e.g. `CORbackup â€¦`) could be uploaded in the Restore dialog while a different semester is open (e.g. `EHS Summer 2027`) and would silently overwrite it.
- **`schema.js`** â€” added `backupStoreDiffers(snapshot, storeName)` (compares the snapshot's `_store` with the open store, case-insensitive; files without a `_store` tag are treated as matching) and `backupMismatchMessage()` (separate wording for a different department vs a different semester of the same department).
- **`backup.js`** â€” `confirmRestore()` adds an explicit `WARNING: â€¦` confirmation naming both stores before anything is written; **Cancel** leaves the semester untouched and keeps the dialog open. The chosen `.json` is also checked as soon as it is picked (`showRestoreFileNotice()`), so the dialog itself shows "Warning: This is a COR backup (COR Fall 2027), not EHS Summer 2027â€¦" before the user presses Restore. Restoring a snapshot/serialized file that belongs to the open store still gets just the ordinary single confirmation. `restoreSelectedBackup()` now reads the snapshot first so the radio path is checked too.
- Verified headlessly: `backupStoreDiffers` false for CORâ†’COR, true for CORâ†’EHS and COR Springâ†’COR Fall, false for a legacy file with no `_store`; picking a COR file on the EHS page shows the red warning and the confirm text names both departments; cancelling leaves EHS's courses unchanged and the dialog open; accepting restores the COR data; an EHS file and a radio-list restore both use the ordinary confirmation; no exceptions, and the full auto-backup suite (#43) still passes.

## 45. Restore is now a hard block across departments/semesters (2026-10-27)
- Supersedes the "warn and let them continue" part of #44: **there is no way to load a backup into a different department or semester.** Course lists never migrate.
- **`backup.js`** â€” the mismatch branch is now `blockMismatchRestore()`: picks a foreign `.json` â†’ the dialog shows "Cannot restore here. This is a COR backup (COR Fall 2027), not EHS Summer 2027â€¦"; pressing **Restore** does *not* prompt for confirmation, writes nothing, keeps the dialog open and shows the red "Restore cancelledâ€¦ choose a backup that matches this semester" message plus an error toast. The radio-list path reads the snapshot first and applies the same check (so even a snapshot whose `_store` was altered is refused). The same-department/same-semester path is unchanged (single overwrite confirmation).
- **`backup.html`** â€” dialog hint now reads "A backup from a different department or semester cannot be restored: course lists never move between departments."
- Verified headlessly: CORâ†’EHS refused with **zero** confirmation prompts and `EHS-200` untouched; COR Spring 2028â†’COR Fall 2027 refused and `COR-100` untouched; a matching EHS file restores `EHS-300` after the ordinary single confirm; a normal radio restore still works (`WIPED` â†’ `EHS-200`); a planted snapshot with a foreign `_store` is refused; no exceptions; the full #43 auto-backup suite still passes.

## 46. Restore rule refined: different semester of the same department is allowed (2026-10-27)
- Supersedes the "block everything" behaviour of #45. The boundary is now the **department**, not the term: people legitimately need to carry a course list forward (COR Fall 2026 â†’ COR Fall 2027, EHS Spring 2025 â†’ EHS Spring 2026).
- **`schema.js`** â€” added `backupDepartmentDiffers(snapshot, storeName)`; `backupStoreDiffers()` still detects any store difference (used to spot the different-semester case).
- **`backup.js`** â€” three outcomes:
  - **Other department** â†’ hard block: `blockMismatchRestore()` writes nothing, asks nothing, keeps the dialog open and says "Restore cancelledâ€¦ Course lists cannot be moved between departments â€” choose a backup for this department." (also applies to a snapshot whose `_store` was edited).
  - **Same department, different semester** â†’ allowed but warned: picking the file shows "Warning: This backup is from COR Fall 2026, not COR Fall 2027â€¦ You can still restore it, but it will replace the data now in COR Fall 2027", and Restore asks a `WARNING â€¦ Restore anyway?` confirmation naming both semesters.
  - **Same semester** â†’ the ordinary single overwrite confirmation, unchanged.
- **`backup.html`** â€” hint: "A backup from another department cannot be restored; one from an earlier semester of the same department can be, after a warning."
- Verified headlessly: helpers CORâ†’COR = same dept, CORâ†’EHS = different dept; COR Fall 2026 â†’ COR Fall 2027 warns and, when accepted, loads `COR-100` (declining left `KEEP-ME` untouched, dialog open); EHS Spring 2025 â†’ EHS Spring 2026 warns and loads `EHS-999`; same-semester file stays a single ordinary confirm; CORâ†’EHS stays blocked with zero prompts; no exceptions; the full #43 auto-backup suite still passes.

## 47. Backup page: removed the now-redundant "Restore From Backup" card (2026-10-28)
- Every row in the **Auto-Backups** card already has its own `Restore` button, so the separate "Restore From Backup" card was duplicating it.
- The card is gone; its two useful entry points now live in the **Auto-Backups** card: a **Restore From Backup** button under the list opens the same dialog (snapshot radios + `.json` upload), which keeps the upload route reachable even when no auto-backups exist yet, and **Backup All Data** stays in its own card.
- Empty-state line in the list now points at the button: "â€¦Use "Restore From Backup" to upload a .json file instead."
- Verified: page headings are now Auto-Backups / Backup All Data / Export Lists to CSV / Restore from Spreadsheet, 5 rows render, the card button opens the dialog (`display:block`), all ten pages load with no exceptions, and the duplicate-course / time-column suites are unaffected.

## 48. Backup page: "Backup All Data" card spans the full width (2026-10-28)
- **`backup.css`** â€” added a `.card-full` modifier to the same rule as `.card-wide`/`.card-csv` (`flex: 1 1 100%; max-width: none`) without the extra bottom margin, and **`backup.html`** now uses `class="card card-full"` for Backup All Data.
- It measures 948px wide â€” identical to the Auto-Backups card above and the CSV card below â€” instead of the old 460px column; the wrapped description is now two lines, so the card is shorter, and the gap above/below stays 20px.
At the bottom of the auto-backups card, there is no need for the extra Restore from Backup button: it is redundant, since ther are aleady restroe buttons on the card for each backup.

## 49. Spreadsheet export robustness + course-row dropdown fixes (2026-11-05)
- **`spreadsheetSortSchedule.js`** Ã¢â‚¬â€ the spreadsheet export used to abort partway for two independent reasons; both fixed:
  - **Unformatted course times no longer crash the export.** `asssembleData` did `time.split(": ")[1].split("-")[0]` whenever `.time` was truthy. A stored time without "`: "` (the registrar "Time Block" fallback string e.g. `"Wed Block A"`, or placeholders `"TBD"`/`"TBA"`) made `split(": ")[1]` return `undefined`, and `.split("-")` on that threw `TypeError`, aborting the whole download. It now checks that `time.split(": ")` actually yields the expected two-part `"â€¦: H:MM AM/PM-H:MM AM/PM"` structure and only then parses start/end (trimmed, with the `9:00`Ã¢â€ â€™`9:00 AM` / `12:15`Ã¢â€ â€™`12:15 PM` normalizations preserved); any other format falls back to blank start/end so the export continues.
  - **A course in a faculty member's schedule that is no longer in the courses list no longer kills the entire export.** `courses.findIndex(num)` returned `-1`, `courses[-1].loc` threw, and the catch `return`ed Ã¢â‚¬â€ escaping the loop and dropping all remaining rows. It now `continue`s past just that one class (still toasting "Could not find Ã¢â‚¬Â¦"), and the later `courses[numIndex].div/.title/.method` reads are guarded because the undeclared course row is skipped. That missing-course `return` was also hiding a second latent crash: even a formatted time with no "`: "` on an *unmatched* course would have aborted the export.
- **`courseEditDropdowns.js`** Ã¢â‚¬â€ the four inline course-cell dropdowns (Division, Location, Method, Semester) saved on the `click` that merely **opens** them, so just opening a cell wrote the select's default first value (`AAO` / `General Classroom` / `STN` / `FA`) into the record and called `saveData()`. Now each `<select>` starts on the cell's **current** value (a blank or unrecognised value is not forced onto an option), and it saves on `change` only, so the row is only written when the user actually picks a different value. This matches the faculty Status dropdown, which already used a change/`blur`-style save.
- Verified (node `--check` + isolated logic runs): both altered files pass the syntax check; formatted times (`Block 1: 8:30 AM-9:45 AM`, `Block 9: 5:30 PM-8:15 PM`) still parse correctly while `TBD`/`TBA`/`Wed Block A`/blank/null no longer throw; an unknown course is skipped (`BUS-101`/`BUS-200` still export, `COR-999` is dropped with a toast); and opening each dropdown preserves the stored value and does not modify the record until a real change.

## 50. Survey "missing" list no longer misreports responders who submitted (2026-11-05)
- **`surveyParse.js`** Ã¢â‚¬â€ `matchPrefsNametoFacultyName()` matched a faculty member to their survey row **case-sensitively**. Survey names are built by `capitalizeFirstLetter` (only the first letter of each word upper-cased), while the roster stores the raw entered case (often all-caps). So `"SMITH" + "J"` (roster) never matched `"Smith" + "j"` (survey), and any responder whose email didn't also link them was wrongly pushed onto the "missing surveys" list. An empty `firstName` also produced a `"lastNameundefined"` key.
- **Fix:** both sides of the name comparison are normalised to lowercase (`lastName + firstInitial` on the roster side, `parts[0] + parts[1][0]` on the survey side), with guards so a blank/malformed name or empty first name yields a clean empty key instead of `undefined`. The email check (`prefIndex`) is unchanged.
- Verified (`node --check` + isolated logic run): a name-only match across casing differences (`SMITH/Jane` vs survey `"Smith, jane"`) is now recognised (was previously reported missing), and an empty-first-name faculty member is no longer keyed as `"lastNameundefined"`.
- Related (not changed here): `report.js:51-54` and `schedStart.js:158-172` use the same `parts[0] + parts[1][0]` name-matching pattern against `lastName + firstName[0]` and could exhibit the same casing sensitivity &#8212; left untouched to avoid regressing those views, but worth the same normalisation if they show false mismatches.

## 51. Once-a-week class at 7:00 PM no longer mislabeled as 5:30 PM (2026-11-05)
- **`parseBlockTime.js`** `` `classBlocks` `` (per&#8209;week&#8209;1 non&#8209;Wednesday branch, lines 63-64) returned the same string for `"7:00 PM"` as for `"5:30 PM"` (`"Block 7&8: 5:30 PM-8:15 PM"`) &#8212; a copy/paste error. `reverseBlockTime` maps that string back to `"5:30 PM"`, so a once-a-week single-slot class placed at 7:00 PM round-tripped and re-sorted as a 5:30 PM class.
- **Fix:** `"7:00 PM"` now maps to its own single-slot block, `"Block 8: 7:00 PM-8:15 PM"` (the "7:00 PM" case was already the correct distinct value in the per-week-2 switch, and `reverseBlockTime` already round-trips it to `"7:00 PM"`).
- Verified (`node --check` + round-trip): `classBlocks('M','7:00 PM',1)` now returns `"Block 8: 7:00 PM-8:15 PM"` (distinct from the 5:30 PM `"Block 7&8"`) and `reverseBlockTime` of it returns `"7:00 PM"`, for M/T/TH. `createGraph.js` already has a `case "Block 8"` that now plots these classes on the 7:00 column instead of incorrectly splitting them into the 5:30 and 7:00 columns.
- Note: the **Wednesday** `"7:00 PM"` case (lines 79-80) was intentionally left mapping to `* Wed Block 9: 5:30 PM-8:15 PM` &#8212; Wednesday evening is a single long block (Block A/B/9 model), so 5:30 PM and 7:00 PM genuinely occupy the same one and the round-trip label of Block 9 is 5:30 PM; there is no distinct Wednesday 7:00 block.

## 52. A failed auto-backup no longer silences backups for 30 minutes (2026-11-05)
- **`schema.js`** `` `scheduleAutoBackup` `` claimed the snapshot slot by writing `meta.lastCreated = now` **before** `takeBackupSnapshot` ran, so that a second tab loading at the same moment would see a fresh `lastCreated` and skip (avoiding a duplicate snapshot). But if the snapshot failed partway (e.g. a transient storage write error), the claim was left in place, and the 30-minute guard at line 459 suppressed *all* retries for the full interval even though no snapshot was persisted for that period.
- **Fix:** the same cross-tab claim is kept (still written before the snapshot so tabs don't double-take), but on failure `scheduleAutoBackup` now **rolls the claim back** to its prior `lastCreated`. A transient error therefore only loses that one attempt; the next interval check can retry. Snapshot-list members are only pruned and persisted on the successful path (near the end of `takeBackupSnapshot`), so rolling back only `lastCreated` leaves the list intact.
- Verified (`node --check` + isolated stubbed-store run): success leaves `lastCreated` at the claim time; a thrown snapshot restores `lastCreated` to its prior value (so a never-backed-up store can retry immediately, and a store with a recent prior backup still counts as recently backed up); the within-30-minute guard still returns early so a second concurrent tab does not duplicate a snapshot.

## 53. Per-week-2 `classBlocks` no longer returns "" for Wednesday start times (2026-11-05)
- **`parseBlockTime.js`** `` `classBlocks` `` with `perWeek === 2` (twice-a-week) had cases only for the M/T-style first-day times (8:30/10:00/11:30/1:00/2:30/4:00/5:30/7:00). Any Wednesday start time (9:00 AM, 10:30 AM, 12:15 PM, 1:45 PM) fell through to the `default` and returned `""`. That silently **wiped the stored time** when a per-week-2 block was computed against a Wednesday cell &#8212; e.g. the HYB branch of `weekDragAndDrop.js:207` calls `classBlocks(newDays, hour, 2)` unconditionally, so a hybrid course dropped on a Wednesday morning cell (reaching the W 9:00 / W 12:15 cells) got `""` and the class was orphaned into the holding pen.
- **Fix:** added the four Wednesday start times to the per-week-2 switch, mapped to the existing Wednesday blocks: `9:00 AM`/`10:30 AM` -> `* Wed Block A: 9:00-11:45 AM`, `12:15 PM`/`1:45 PM` -> `* Wed Block B: 12:15-3:00 PM`. These already round-trip through `reverseBlockTime` and are graphed by `createGraph`.
- Verified (`node --check` + round-trip): `classBlocks('W','9:00 AM',2)` and `classBlocks('W','12:15 PM',2)` now return the Wed A/B blocks (previously `""`), with `reverseBlockTime` recovering `9:00 AM` / `12:15 PM`; the M/T twice-a-week cases are unchanged.
- Note: the direct drag of a HYB class onto `W 9:00 AM`/`W 12:15 PM` is still pre-empted by the earlier `weekDragAndDrop.js:53` guard ("Cannot put a hybrid class here"), so this fix mainly closes the latent gap for the other per-week-2-on-Wednesday code paths rather than a newly-reachable drag.

## 54. Week-grid loop counters no longer leak onto `window` (2026-11-05)
- **`weekFillClasses.js`** &#8212; `showIndividualClasses()` and `createDragnDropInformation()` used `for (i = 0; ...)` / `for (j = 0; ...)` with undeclared `i` and `j`. Each missing `let` created an implicit global on `window`, the same robustness defect the earlier closed sweep (#26/#27) cleared from the other files (this one was missed). It would also throw under strict mode / ES modules.
- **Fix:** declared both loop counters as `let`, scoped to their loops. The `j` index is still passed to `assembleDraggerID` unchanged; the other `for (var i = ...)` loops in this file were already properly declared.
- Verified (`node --check`): syntax OK; a scan for bare (undeclared) `for (...)` initializers finds none left in the file.

## 55. Courses CSV export now quotes/escapes fields (2026-11-05)
- **`backup.js`** &#8212; `downloadObjectAsCSV()` (used by `courses2CSV`) built the CSV with raw `Object.values(row).join(',')` and no quoting or escaping. Any course title/division containing a comma or newline split into extra columns (and an embedded double-quote would corrupt the whole line), producing a broken `{currStore} courses.csv`. The parallel faculty exporter (`fac2CSV`) correctly used `Papa.unparse`; only this hand-joined path was broken.
- **Fix:** added an RFC 4180-style `escapeCSVField()` helper that quotes a field when it contains a comma, double-quote, newline or carriage return, doubling any embedded quotes, and coerces `null`/`undefined` to "". Both the header row and every data row now escape each cell before joining.
- Verified (`node --check` + isolated run): a comma title round-trips as `"Intro, with comma"`, an embedded quote as `"Quote ""inside"" title"`, a multi-line title stays a single field, and null/undefined values become empty cells; simple values are left unchanged.

## 56. `capitalizeFirstLetter` now title-cases names correctly (2026-11-05)
- **`faculty.js`** &#8212; `capitalizeFirstLetter()` was `string.charAt(0).toUpperCase() + string.slice(1).toLowerCase()`, which lowercased the **entire** remainder. Names entered or loaded through the Add-Faculty flow (`facDeleteSelect.js:100-101`) and the CSV save were mangled: `"MCDONALD"` &#8594; `"Mcdonald"`, `"Van Dyke"` &#8594; `"van dyke"`, `"McCall"` &#8594; `"Mccall"`.
- **Fix:** title-cases each letter-run (uppercasing the first letter and lowercasing the rest) and then restores the **`Mc` / `Mac` surname-prefix** spelling so the remainder after the prefix is capitalised too &#8212; `"MCDONALD"` &#8594; `"McDonald"`, `"MCCAFFREY"` &#8594; `"McCaffrey"`, `"MACDONALD"` &#8594; `"MacDonald"`. Non-prefix names are normalised to title case without flattening mid-word capitals: `"Van Dyke"` stays `"Van Dyke"`, `"john"` &#8594; `"John"`, `"O'Brien"`/hyphenated names are preserved. (This is deliberately a proper name-capitaliser rather than a plain first-letter cap.)
- Verified (`node --check` + a 13-case run, all passing): `MCDONALD`/`mcdonald`/`McDonald` all &#8594; `McDonald`; `McCall`, `McAuliffe`, `MacDonald`, `Van Dyke`, `john`, `smith`, `O'Brien`, `McDonald-Smith` all match expected.

## 57. Availability checks now all use the canonical `isAvailability` (accepts "TRUE") (2026-11-05)
- Several modules tested `available === true || "true"` but omitted the string form `"TRUE"`, even though the canonical `isAvailability()` (`schema.js:58`) accepts all three. A faculty record whose `available` was stored/maintained as a `"TRUE"` string was therefore counted as unavailable in some paths but available in others.
- **Fix:** replaced every hand-rolled `available === true || available === "true"` (and the `=== true`-only variants) with the shared `isAvailability(...)` helper: `facEditTable.js` (checkbox), `report.js` (report rows + the no-classes list), `schedStart.js` (dropdown population), `surveyParse.js` (survey-missing matching), `assignCoursesBuild.js` (three sites: available-faculty gate, name select, name-collection loop), and `faculty.js` (both `saveData` and `generateAvailableCount`). `isAvailability` is defined in `schema.js`, which loads before every other script on all pages, so it is in scope everywhere.
- Verified: all changed files pass `node --check`; a scan finds no remaining field-level `available === "true"`/`"TRUE"` hand-rolled checks (only the schema.js canonical definition remains), and all affected pages load `schema.js`.

## 58. Survey duplicate-email dedup now finds the right columns and the right row (2026-11-05)
- **`surveyParse.js`** &#8212; `findAndLogDuplicateEmails()` / `removeDuplicateEmailsAndKeepLatest()` had two defects:
  - **Hardcoded columns.** It read Timestamp and Email from fixed cells `array[i][0]` / `array[i][1]`, even though the same file locates those columns dynamically by header (`.includes("Timestamp")`, `.includes("Username")||.includes("Email")`). A survey export whose first two columns aren't Timestamp/Email deduped on the wrong cells (e.g. timestamps keyed by "First Name").
  - **Stale-index splice.** It removed duplicate rows with `array.splice(emailMap.get(email), 1)`, but a splice shifts every later index down by one and the cached indexes were never re-based &#8212; under non-monotonic timestamps it could delete the wrong (shifted) row.
- **Fix:** column indexes are now resolved from the header row using the same `includes()` logic as the parser, and passed into the dedup. The function now decides the latest-timestamp row per email (trimmed + lower-cased, so `bob@X.edu` and `Bob@x.edu` match) and **rebuilds** the kept array instead of splicing, so shifting indices can't remove the wrong row. Empty-email rows are always kept, and if either column isn't found the data is returned untouched (guarded by a not&#8209;found check &#8212; note a legitimate column can be index 0, e.g. a Google-Forms export whose first column IS Timestamp).
- Verified (`node --check` + isolated run, all passing): dedup works when Email is column 3 / Timestamp column 1; when Timestamp is in column 0 (the common Google-Forms layout); matches case-insensitively and keeps blank-email rows; and leaves data untouched when the Timestamp or Email header is missing.

## 59. New-semester copy now fills the same division's lists and can't leak across departments (2026-11-05)
- **`index.js`** &#8212; `setNewStore()` seeds a brand-new semester by copying the previous semester's `faculty` and `courses` forward. Review found the mechanism correct for the normal case (COR Fall 27 &#8594; COR Fall 28 copies COR's lists with everyone reset to available/unscheduled and sections reset to 0) but two latent defects:
  - **Un-guarded `courses` copy.** The `courses` block ran for any missing `courses` key even when the department changed, writing an empty `courses = []` using an `oldStoreInstance` that was never opened on a department change. Cross-department semesters were written to (an empty array) instead of left untouched.
  - **Coarse "store has data" gate.** The copy was gated on `keys.length > 0` &#8212; if a store already had *any* key (e.g. just an `_autobackupMeta`/snapshot key, or a partial setup where faculty exists but courses doesn't), the whole copy was skipped, so a new COR Fall 28 with only a `_autobackupMeta` key would start empty despite being the same division.
- **Fix:** the faculty and courses copy now both live under `oldDepartment === newDepartment`, so a change of department leaves the new store genuinely untouched (EHS data can never be copied into/nor copied from BUS). Each list is copied independently and only when *that specific key* is absent, matching "added if not already present". Faculty are reset to `currentCourses: [] / available: true / notes: ""` and courses to `sections: 0` via `map`/`Object.assign` (no longer mutating records read from the store in place).
- Verified (`node --check` + isolated run): same-division fresh store gets the copied lists (schedules cleared); cross-division fresh store has **no** faculty/courses keys written (no BUS&#8594;EHS leak); a store that already has faculty but no courses keeps its faculty and only gets courses; a store holding only an `_autobackupMeta` key still gets both lists copied.

## 60. Week Grid: switching single/double no longer reports "already occupied" for another name (2026-12-06)
- **Symptom:** on `weekGrid.html`, right-clicking a person's secondary (sister) dragger and choosing "Switch Between Single and Double Classes" popped "The class time at T1:00 is already occupied." whenever the target slot already held *any* other professor's name, even though the Week Grid intentionally allows several names in one time slot.
- **`rightClick.js`** — `isCellOccupied(cell)` treated any dragger in the target cell as a conflict. It now takes the moving instructor's `shortName` plus the id of the dragger being moved: in the week grid (dragger ids are `ShortName#index/course`) only a dragger whose `#`-prefix matches the *same* instructor counts as occupied, and the moving dragger itself is skipped. In the individual-schedule view (no `shortName`, ids have no `#`) any dragger still counts, preserving its occupancy guard.
- Both conversion branches now call `isCellOccupied(sisterTarget, context.shortName, selectedDiv)`, so a slot shared with a different name no longer blocks the switch; a genuine conflict with the same instructor's class still shows the toast.
- Verified (`node --check`): syntax OK; `context.shortName` is populated only in the week view (from `resolveFacultyContext`), so the individual-schedule behaviour is unchanged.

## 61. Section Numbering Redesign + Assign Courses Drag-Drop Fixes (2026-12-07)

### Section Numbering Redesign (Core Architecture)
- **`schema.js`** — Added `sectionNumbers` array to course record; expanded `semesterData.currSections` to individual section objects `{baseNum, sectionNum, sectionIndex, assignedFaculty}`. Added helpers: `generateSectionNumbers(baseNum, count)`, `parseSectionNumber(fullNum)`, `MAX_SECTIONS_PER_COURSE=40`. Updated normalization functions for full backward compatibility (auto-generates missing `sectionNumbers`, expands old `currSections` format, handles both faculty formats).

### Courses Page (`courses.html`, `courses.js`, `coursesCRUD.js`, `courseEditTable.js`)
- **Add modal**: New "Number of Sections" dropdown (1-40).
- **Table display**: Shows section range (e.g., "7 (01-07)").
- **Edit sections**: Increasing count appends new section numbers; decreasing checks for assigned sections in removed range → modal with faculty names → user confirms.
- **Delete**: Checks for assigned sections → shows details → user confirms.
- **CSV import**: Generates `sectionNumbers` from CSV `Sections` column.

### Assign Courses Page (`assignCoursesBuild.js`, `assignCoursesDND.js`, `assignCoursesSingleNames.js`, `assignCourses.html`, `assignCourses.css`)
- **One drop box per section** (not per course).
- **Visual grouping**: Sections grouped by base course with header rows (e.g., COR-110 header → COR-110-01, COR-110-02).
- **Drag-drop**: Stores full section number in `faculty.currentCourses.num`, updates `semesterData.currSections.assignedFaculty`.
- **Toast notification**: "Assigned [faculty] to COR-110-03".
- **Column widths**: 40% left (course), 60% right (drop box).
- **Left column format**: "COR-100-01: Course Title — Faculty Name" on one line.
- **Dark mode fix**: Left column text uses `var(--text)` instead of hardcoded `#111`.
- **Drag-drop fixes**:
  - Fixed malformed HTML structure in `assignCourses.html` (scripts/links moved inside `<head>`).
  - Moved holdingPen `ondragover`/`ondrop` handlers to JS `startup()` (runs after DOM ready + scripts loaded).
  - Fixed `drop()` in `assignCoursesDND.js` to use `target` parameter directly instead of incorrectly overwriting with `ev.target.parentNode` (which pointed to source box when dropping on a dragger).
  - Fixed double `setAttribute('class', ...)` bug that wiped the first class (`box` + `dropTarget` became just `dropTarget`).

### Spreadsheet Page (`spreadsheetSortSchedule.js`)
- **Removed `addSectionNumbers()` entirely** — no more renumbering on export.
- Uses stable section numbers from `faculty.currentCourses.num` directly.

### Backup/CSV Import (`backupSpreadsheet.js`, `parseCSV.js`)
- **Registrar CSV**: Generates `sectionNumbers` from section count; uses full `Section Name` (e.g., "COR-110-01") for faculty assignments.
- **Course CSV**: Generates `sectionNumbers` from `Sections` column.

### Migration (`currentStorage.js`)
- Runs **once per semester** on first load after deploy.
- Detects old format → generates `sectionNumbers`, expands `currSections`, converts `faculty.currentCourses.num` to full section numbers.
- Sets `_sectionNumberingMigrated` flag to prevent re-running.
- Handles partial migrations, concurrent tabs, and retries on failure.

### Week Grid / Schedule Individuals
- Already display `faculty.currentCourses.num` → now shows full section numbers automatically.
- **Symptom:** on `weekGrid.html`, right-clicking a person's secondary (sister) dragger and choosing "Switch Between Single and Double Classes" popped "The class time at T1:00 is already occupied." whenever the target slot already held *any* other professor's name, even though the Week Grid intentionally allows several names in one time slot.
- **`rightClick.js`** &#8212; `isCellOccupied(cell)` treated any dragger in the target cell as a conflict. It now takes the moving instructor's `shortName` plus the id of the dragger being moved: in the week grid (dragger ids are `ShortName#index/course`) only a dragger whose `#`-prefix matches the *same* instructor counts as occupied, and the moving dragger itself is skipped. In the individual-schedule view (no `shortName`, ids have no `#`) any dragger still counts, preserving its occupancy guard.
- Both conversion branches now call `isCellOccupied(sisterTarget, context.shortName, selectedDiv)`, so a slot shared with a different name no longer blocks the switch; a genuine conflict with the same instructor's class still shows the toast.
- Verified (`node --check`): syntax OK; `context.shortName` is populated only in the week view (from `resolveFacultyContext`), so the individual-schedule behaviour is unchanged.

## 62. Report page: missing-teachers count fixed for stable section numbers (2026-12-08)
- **Symptom:** the Report said e.g. "HUM-110: Missing 15 teachers" even though 4 of its 15 section slots were filled — every course reported *all* of its sections missing.
- **Root cause:** the section numbering redesign (#61) made faculty `currentCourses[].num` store the **full section number** (`HUM-110-01`), but `report.js` was not in that redesign's "Files to Modify" list and still keyed counts by the raw `num`. `countClasses()` therefore produced counts under `HUM-110-01`, `HUM-110-02`, … while the comparison loop matched them against `courses[i].num` (the **base** number `HUM-110`). No key ever matched, so `diff` fell back to `course.sections` for every course.
- **Fix (`report.js` `countClasses()`):** each assignment's `num` is now normalised to its base course number with the existing `parseSectionNumber()` helper (`schema.js`, loads before `report.js` on every page) before counting, with a fallback to the raw `num`. Old-format base numbers (`HUM-110`), new section numbers (`HUM-110-01`), and a mix of both in one dataset all aggregate under `HUM-110`.
- **Regression tests (new):** `tests/report.countClasses.test.js` — plain Node, no framework (`node tests/report.countClasses.test.js`). Loads the real `schema.js` + `report.js` in a `vm` sandbox with a stubbed DOM, and covers: section-numbered assignments counting under their base number (HUM-110 4/15 filled → missing **11**, not 15), legacy base-number data, and mixed old/new formats.
- Verified: watched the tests fail first reproducing the exact bug (counts keyed `HUM-110-01…04`, lookup finding nothing), then all 3 pass after the fix. Committed as `260709e` and pushed; GitHub Pages redeploys automatically.
- Note (no code change): the live site and a local copy keep **separate** IndexedDB data stores (per-origin), so counts/assignments can differ between them until a backup is restored across — this was diagnosed while confirming the deployed code matched local.

## 63. Backup page: "All Departments in This Browser" — cross-department listing + collated export (2026-12-08)
- **New capability:** every department/semester is a separate named IndexedDB database on the origin ("COR Fall 2027", "EHS Fall 2027", "BUS Fall 2027", …). A new card on the Backup page enumerates them all from one place and shows what each contains — e.g. "COR Fall 2027 — 12 faculty · 31 courses · 48 sections (12 assigned) · 2 prefs · 3 backups", with a "(current)" badge and each store's last auto-backup stamp.
- **Collated export:** "Export All Stores (.json)" downloads ONE file (`Schedulator all departments MM-DD-YY HH-MM.json`) holding every store's four Schema records (`faculty`, `courses`, `semesterData`, `facultyPreferences`) keyed by exact store name, for offline collation across departments. Read-only: nothing is written to any store, and internal keys (`_autobackupMeta` etc.) are stripped. The file is intentionally NOT a restore file (per-semester restore stays guarded by #44–#46).
- **`storeContents.js` (new, backup.html only)** — enumeration uses `indexedDB.databases()` where available, merged with a localStorage registry (`schedulator:knownStores`) that `currentStorage.js` feeds via `rememberStoreName()` (guarded, no-op elsewhere) so older Firefox without `databases()` still lists stores the device has opened. Each candidate database is read RAW (one readonly transaction on its `keyvaluepairs` store; an `open()` on a nonexistent name aborts its upgrade transaction so no empty databases are created), and only databases holding at least one application key count as semester stores — localforage's own default DB and strangers are filtered out. Pre-migration (course-level) `currSections` are summed so the section count stays truthful on unmigrated data.
- **Tests:** `tests/storeContents.collate.test.js` (`node tests/storeContents.collate.test.js`, real schema.js + storeContents.js in a vm sandbox) covers the collated payload structure (exact store names, tagging/timestamp, underscore-key stripping, empty/null tolerance) and the summary line. All pass; `node --check` clean on both touched JS files.
- Caveat unchanged from #62: stores are per browser and per origin (local vs. online), so the card only sees stores created in *that* browser on *that* site.

## 64. Removing a section now asks WHICH one; numbering keeps gaps; refills reuse them (2026-12-08)
- **New behaviour (Courses page, section-count dropdown decreased, e.g. 10 → 9):** a proper modal (`#removeSectionModal`, replacing the old `confirm()` that always truncated the tail) lists every section of the course with the faculty member teaching it — assigned sections show "COR-110-05 — Smith, Amy", empty ones "(unassigned)" — each with a radio button. Removing more than one section (e.g. 10 → 7) chains the modal once per section. Cancel leaves everything untouched. The removed section is also stripped from any faculty member's schedule (`killZeroSections`) and drops out of `semesterData.currSections`.
- **Stable numbering with gaps:** remaining section numbers keep their values exactly — removing `COR-110-05` from 01–10 leaves 01–04 and 06–10 in place. The Courses table's Sections column now shows the gap-aware range (new `compactSectionRange()`, e.g. "01-04, 06-10") instead of the never-populated `sectionRange` field.
- **Increasing refills gaps first:** new sections take the LOWEST unused number (so raising 9 back to 10 after removing 05 recreates `COR-110-05`, not a new tail number), continuing past the maximum only when there are no gaps. The old increase path regenerated 01–NN wholesale (`generateSectionNumbers`), which would have renumbered surviving sections and resurrected removed numbers — replaced with `appendSectionNumbers()`. Both helpers live in schema.js, never mutate their inputs, and are capped by `MAX_SECTIONS_PER_COURSE`.
- **Latent data-loss bug fixed on the way:** `getCurrentTotalSections()` (courses.js) rebuilt `semesterData.currSections` from scratch with `assignedFaculty: null` on every courses-page save — silently wiping every assignment. It now runs the rebuilt list through new `preserveAssignedFaculty(old, new)` (schema.js), which carries assignments over by `sectionNum`, so ordinary saves, removals and additions keep who-teaches-what intact.
- **Tests:** `tests/sectionNumbers.helpers.test.js` (`node tests/sectionNumbers.helpers.test.js`; real schema.js in a vm sandbox, RED→GREEN) covers gap-first appending, no-renumber guarantee, compact ranges and assignment preservation incl. old-format tolerance. Full suite (18 tests across 3 files) passes; `node --check` clean on all touched JS.

## 65. Fix: reducing a course's sections zeroed it instead of removing one (2026-12-08)
- **Symptom:** reducing a course's section count by 1 (e.g. 10 → 9) instantly set the course to **0 sections**; the removal modal never appeared.
- **Root cause:** the Courses table rows are *projections* built by `showAllCourses()` (courses.js) that listed only `div/num/title/loc/method/sem/sections/sectionRange` — **`sectionNumbers` was left off**. The section-count change handler and the new removal flow operate on those row objects, so `course.sectionNumbers` was `undefined`: the flow computed an empty list, took the "nothing left to remove" branch, and saved `sections: 0`. (The pre-#64 code masked this because it only ever *overwrote* `sectionNumbers` wholesale; #64 was the first feature to *read* them from a row.)
- **Fix:** rows now carry the **full stored record** (`Object.assign({}, courseList[index], …)` plus the computed method/sections/sectionRange), so every field — especially `sectionNumbers` — travels with the row through edit and save. Also hardened `removeSectionFlow()` with a drift guard: a course with sections but a missing number list regenerates its stable numbers instead of ever zeroing.
- **Bonus fix found by the new test:** gap refills were appended at the END of `sectionNumbers` (02…10, 01), making positional `sectionIndex` disagree with the numeric suffix; the increase path now keeps the list numerically sorted.
- **Tests:** new end-to-end regression `tests/courseReduceSection.test.js` (`node tests/courseReduceSection.test.js`) drives the REAL page flow — `showAllCourses` → table select change → removal modal → `saveData` → `getCurrentTotalSections` — over an in-memory store with real schema normalization: modal opens listing all 10 sections, chosen section removed (9 remain, tail numbers intact), re-increasing refills gap 01 with no renumbering, and the rebuilt semester sections keep assignments with the refilled section unassigned. Full suite (21 tests, 4 files) passes; scratch repro harness removed.

## 66. Courses: removed the "01-12" range hint next to the sections dropdown (2026-12-08)
- Per request, the little range statistic beside the sections select (`section-range` span, showing e.g. "01-12" / "01-04, 06-10") is gone — the dropdown number alone. The now-unused `sectionRange` computation in courses.js was removed with it (its only consumer was that span). Behaviour of the count editor is unchanged; full regression suite passes.

## 67. Restore dialog now imports another instance's backups, incl. "all departments" exports (2026-12-08)
- **New capability:** data lives per-browser/per-origin (#62), so moving between instances (local ↔ tyl330915.github.io ↔ another computer) previously required per-semester files plus a Home-page semester switch for each — and the collated "all departments" export (#63) could not be loaded back at all. Now **Restore From Backup** accepts any `.json` saved from another instance:
  - **Single-semester backup** (`CORbackup …json`) — unchanged guards: same semester → one confirm; different semester of the same department → warning confirm; other department → hard block (#44–#46 preserved).
  - **Collated all-departments export** (`Schedulator all departments …json`) — the dialog lists every semester it contains with counts and, on confirm, imports **all of them in one shot**, each into its own named store (`COR Fall 2027` → the `COR Fall 2027` store here). Picking the file shows an immediate notice naming the stores; the confirm spells out that existing semesters are replaced.
- **Safety:** before overwriting any semester that already holds data here, `restoreCollatedBackup()` takes a **pre-import auto-backup snapshot** of the existing data (same rolling snapshot mechanism), so an accidental import is reversible from the Auto-Backups card. Imported store names are registered for the "All Departments" list (`rememberStoreName`). The page's open instance is reused when the imported semester is the current one, keeping its read cache coherent; the post-import redirect to Courses reloads everything else cleanly.
- **Implementation:** `schema.js` adds `collatedImportPlan(payload)` (pure validation/summary — also drives the confirm text and refuses files with no importable stores) and `restoreCollatedBackup(payload)` (per-store writes + safety snapshots; per-store try/catch so one bad store can't abort the rest, reported as `skipped`). `backup.js` routes collated files in the upload branch before the single-store guards, using the literal type tag (`backup.js` also loads on spreadsheet.html, where storeContents.js is absent).
- **Tests:** new `tests/collatedImport.test.js` (`node tests/collatedImport.test.js`, real schema.js over a fake multi-store localforage) covers: plan validation/summary (incl. rejecting per-semester backups, garbage, empty/irrelevant stores), exact-name store writes with data intact, mandatory pre-overwrite safety snapshot, and clean no-op on invalid payloads. Full suite now 26 tests across 5 files, all passing; `node --check` clean.

## 68. Backup page: removed the "All Departments in This Browser" card (2026-12-08)
- Per request, the card added in #63 (per-store listing + "Export All Stores") is gone: `backup.html` card and script tag removed; `storeContents.js` and its test suite deleted; the `.store-*` styles removed from `backup.css`; the `rememberStoreName` registry hook dropped from `currentStorage.js` and `schema.js` (the registry existed only to feed that card).
- **Kept:** the cross-instance IMPORT side of #67 — `collatedImportPlan()` / `restoreCollatedBackup()` in schema.js and the collated-file branch in the Restore dialog — so any "all departments" `.json` exported earlier (or from another instance) still imports exactly as before. Single-semester backups (`backupAllData`) remain the normal interchange between instances.
- All remaining suites pass (21 tests across 4 files); grep confirms no dangling references.

## 69. Master-data tidy-up: deleting/replacing courses now removes their faculty links (2026-12-08)
- **Symptom:** after replacing old per-section course rows (COR-110-01, COR-100-02, …) with single course lines + section counts, the old data survived in the master data — faculty members still carried the deleted courses (with their days/time/method) in `currentCourses`, surfacing on the Week Grid/individual schedules.
- **Root cause:** nothing ever reconciled `faculty.currentCourses` against the course list. The delete button cleaned only the one deleted course's exact numbers (`killZeroSections`), and the CSV import path (parseCSV.js → `saveData`) **replaces the whole course list without any cleanup** — every course that disappeared left its faculty links orphaned.
- **Fix:** every courses-page save now reconciles the master data. `saveData()` (coursesCRUD.js — the single choke point for deletes, CSV list replacement, inline edits incl. renumbering, section-count changes, and add) runs new schema.js helpers: `buildValidCourseNumSet(courses)` (every surviving base number + stable section number, normalized) and `removeOrphanFacultyCourses(faculty, validNums)` (drops entries whose number no longer exists, together with their time links; clears a faculty member left with nothing, same shape as killZeroSections). A toast reports how many stale links were removed. Guard note: an EMPTY valid set is honoured (all links orphaned), but a missing set cleans nothing so a bad caller can't wipe data.
- `semesterData.currSections` needed no extra pass: `getCurrentTotalSections` already rebuilds it from the saved list on every save (#64), so deleted courses' sections (and their assignments) drop out naturally.
- **Tests:** new `tests/facultyOrphanCleanup.test.js` (`node tests/facultyOrphanCleanup.test.js`, RED→GREEN; real schema.js in a vm sandbox) covers set building, mixed valid/orphan removal with untouched survivors, case-insensitive matching both sides, `currentCourses` deletion when empty, and clean no-ops for empty/missing inputs. Full suite: 27 tests across 5 files, all passing.
## 70. Fix: pre-numbering bare-base course entries (e.g. "CDS-180") now count as orphans (2026-12-08)
- **Symptom (screenshot, Spreadsheet page, COR Spring 2027):** old `CDS-180` rows — bare base number with faculty and times — still appeared above the correct `CDS-180-01…13` rows. The #69 cleanup kept them because its valid-number set included every course's bare base number, so base-number relics of the pre-numbering era passed as "valid".
- **Root cause of the rule change:** since the numbering redesign (#61) and the registrar import (#61: full "Section Name"), NOTHING writes bare base numbers into `faculty.currentCourses` anymore — Assign Courses stores full section numbers, the spreadsheet importer stores the full section name (`backupSpreadsheet.js:229`), and the week grid only mutates existing entries' days/time. Verified by grep before changing the rule. Bare-base entries are therefore strictly relics once their course has section numbers.
- **Fix:** `buildValidCourseNumSet()` tightened — for a course WITH `sectionNumbers`, only those section numbers are valid and the bare base is NOT; a course WITHOUT sectionNumbers (legacy/0-section) keeps its bare base valid. The cleanup hook in `saveData` (#69) now sweeps these on any Courses save, and a second hook in `showAllCourses` (courses.js) sweeps proactively on Courses page load (write only fires when something was actually removed, with the same toast), so existing stores like COR Spring 2027 self-heal on the next visit.
- **Tests:** `tests/facultyOrphanCleanup.test.js` updated (RED→GREEN): bare base of a sectioned course is an orphan (exact CDS-180 scenario), course without sectionNumbers keeps bare-base validity, trimming/case assertions moved to the section-number path. Full suite: 28 tests across 5 files, all passing.

## 71. Assign Courses: course header bands always black text, both themes (2026-12-08)
- **Symptom:** in Dark Mode the course header bands (`COR-110 (7/12)`) rendered white text — `var(--text)` flips to white — on updateDragTable's pale status fills (yellow/green/red), leaving them barely readable.
- **Fix:** header text is now fixed near-black in both themes: the inline creation style in `assignCoursesBuild.js` set to `#111`, plus a CSS guarantee `#nameDragTable th.course-header { color: #111 !important }` in assignCourses.css (the !important is required because inline styles beat classes; it also covers header cells rewritten by updateDragTable). The left column cells keep `var(--text)` — they sit on theme backgrounds, not pale fills. Full suite passes; `node --check` clean.

## 72. Cloudflare migration Phase 0: single storage layer, Export All Data, key inventory (2026-12-20)
- **Context:** Phase 0 of `scheduling-cloudplan.md`, adapted to the app's real persistence (per-semester localforage/IndexedDB stores, not `localStorage`).
- **New `app/js/storage.js`** (loaded after `localforage.js`, before `schema.js`/`theme.js`/`currentStorage.js` on all 10 pages) is now the only file touching localforage/localStorage: `storage.openSemesterStore(name, normalize)` moves the caching/normalizing facade out of `schema.js` (adds `load/save/remove` aliases and records opened names in `schedulator:knownStores`); `activate/load/save/remove/keys` for the active semester store; `getSetting/setSetting/getSettingKeys` for the default localforage instance (`currentStore`); `getLocal/setLocal` for localStorage (theme); `listStoreNames()` merges the registry, saved `currentStore`, and `indexedDB.databases()`; `exportAll()` builds a `schedulator-collated` payload with only the four `Schema.keys` per store (internal `_autobackup*`/migration keys stripped) plus `_settings`, using a read-only raw IndexedDB scan when available so stranger databases on the origin are never opened or modified.
- **`schema.js`:** `openSemesterStore(name)` now delegates to `storage.openSemesterStore(name, normalizeByKey)`; all existing `currentStore.getItem/setItem` call sites are unchanged, so Phase 3 needs to change `storage.js` internals only.
- **Direct calls routed through `storage.*`:** `theme.js` (`getLocal/setLocal`), `currentStorage.js`, `index.js`, `backup.js` (`getSetting/setSetting('currentStore')`, plus `storage.activate(currentStore)`); index.js debug keys use `getSettingKeys()`.
- **Backup page:** new "Export All Data" card/button → `exportAllData()` downloads `Schedulator all departments MM-DD-YY HH-MM.json`; the existing Restore From Backup collated branch imports it in one step.
- **Inventory:** new `storage-inventory.md` maps every localStorage key, default-DB setting, per-semester store key and internal key to the proposed cloud documents (`COR/schedule/Spring 2027`, `COR/courses`, `COR/faculty`), noting that `faculty.currentCourses` holds semester-specific assignments and `facultyPreferences` is grouped into the schedule doc.
- **Tests:** new `tests/storage.test.js` (vm sandbox + fake localforage/localStorage/indexedDB; 6 tests: normalization/callbacks, active-store load/save/remove/keys, settings/local helpers, registry + listing excludes the default `localforage` DB, `exportAll` shape/filters/settings + `collatedImportPlan` validity, round-trip via `restoreCollatedBackup`); `tests/collatedImport.test.js` loads `storage.js` before `schema.js`. Full suite: 34 tests across 6 files pass; `node --check` clean on all touched JS. Note: this folder has no `.git`, so no commit/push was possible here.

## 73. Cloudflare migration Phase 1–2 scaffold: Pages Functions API, D1 schema, Access auth, audit log, backup Worker (2026-12-20)
- **Tooling/config:** new `package.json` + `package-lock.json` (Wrangler 4.176 devDependency; scripts `test`, `cf:dev`, `cf:migrate:local`, `cf:migrate:remote`, `cf:deploy`, `cf:backup:deploy`), `.gitignore` (`node_modules/`, `.wrangler/`, `.dev.vars`, `*.bak`), `.dev.vars.example`, root `wrangler.toml` (Pages `pages_build_output_dir = "."`, D1 binding `DB`, placeholder `database_id`), and `migrations/0001_initial.sql` (`documents`, `users`, `user_departments`, `audit_log` with indexes and CHECK constraints).
- **Pages Functions API:** route wrappers `functions/api/doc.js` (GET/PUT), `functions/api/admin/schedules.js`, `functions/api/admin/export.js` over `functions/_lib/{http,keys,access,users,audit,api}.js`:
  - **Auth:** verifies `Cf-Access-Jwt-Assertion` (fallback `CF_Authorization` cookie) as RS256 via WebCrypto against `<ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs` (JWKS cached 5 min, unknown `kid` retried once); checks issuer, audience (`ACCESS_AUD`), and expiry; missing config/token fails closed with 401. Emails normalized; a valid Access user missing from `users` gets 403 (never a default role). Roles from `user_departments`: viewer read-only, editor read+write, admin all departments; admin endpoints require `is_admin`.
  - **Doc keys:** strict `<DEPT>/schedule/<Fall|Spring|Summer> <YYYY>`, `<DEPT>/courses`, `<DEPT>/faculty` parsing (uppercase department; malformed key → 400).
  - **GET /api/doc?key=...:** `{key, department, kind, json, version, updated_by, updated_at}`, 404 when absent.
  - **PUT /api/doc?key=...:** body `{version, json}`; optimistic concurrency (version 0 creates v1; stale/missing-doc non-zero version → 409 including current doc `{json, version, updated_by, updated_at}` or `json:null, version:0`); 1,000,000-byte document limit → 413; saves audit row (`action` `create`/`save`) whose `detail` JSON summarizes changed top-level keys/counts (array lengths, object field diffs).
  - **Admin:** `/api/admin/schedules?term=...` validates term and returns all departments' schedule docs sorted by department; `/api/admin/export` returns a JSON attachment with `{exported_at, exported_by, documents, users, user_departments}`.
- **Backup Worker:** `workers/backup/wrangler.toml` + `workers/backup/src/index.js` (cron `0 7 * * *`, D1 `DB`, R2 `BACKUPS` bucket `schedulator-backups`) writes `backup-YYYY-MM-DD.json` (documents/users/user_departments, parsed JSON) to R2; on failure logs, optionally POSTs to `ALERT_WEBHOOK_URL` (`text` + `content`), and rethrows.
- **Docs:** `CLOUDFLARE_SETUP.md` runbook for the remaining account-level steps (login, D1 create/migrate, R2 bucket + lifecycle, seeding users/roles, Pages project, Access app, Worker deploy); design and plan under `docs/superpowers/{specs,plans}/2026-12-20-phase1-2-cloudflare-backend*`.
- **Tests:** `tests/helpers/backendHarness.js` (D1 adapter over Node 24 `node:sqlite` applying the real migration); new `tests/backend.api.test.js` (16 tests: key/body validation, JWT missing/expired/wrong audience/issuer/signature/missing config, JWKS caching, cookie-token fallback, unknown-user 403, viewer/editor/admin permission matrix, cross-department denial, create/update flow, stale-version 409 with current doc, non-zero create conflict, audit rows + object/array change summaries, admin schedules/export, `summarizeChanges` unit cases) using real WebCrypto RSA keys + mocked JWKS fetch; new `tests/backupWorker.test.js` (4 tests: UTC key naming, R2 backup payload, R2 failure webhook + rethrow, default `scheduled` export). Full suite: 54 tests across 8 files pass; `node --check` clean on all new JS; verified with Wrangler 4.176: `wrangler d1 migrations apply schedulator-db --local` succeeded, `wrangler deploy --dry-run -c workers/backup/wrangler.toml` bundled, and `wrangler pages functions build` compiled. No Cloudflare account resources were created from this environment; the runbook covers those steps.

## 74. Cloudflare setup: bind real D1 database id in Pages and backup Worker config (2026-12-21)
- **What changed:** after creating the remote D1 database (`schedulator-db`), its `database_id` (`c480c384-fe12-423a-884b-2edd3a328cd0`) replaced the `REPLACE_WITH_D1_DATABASE_ID` placeholder in both `wrangler.toml` and `workers/backup/wrangler.toml`, so the Pages Functions API and the backup Worker target the real database.
- **Verification:** Wrangler D1 create succeeded; `npx wrangler d1 migrations apply schedulator-db --remote` pending (next setup step). R2 bucket creation is blocked until R2 is enabled on the Cloudflare account (API error 10042), so the backup Worker is not deployable yet.
- **Left uncommitted:** `seed.sql` (local seed data with personal emails; also stores multi-department strings like `'COR, EHS, CCM'` in `user_departments.department`, which does not match the one-department-per-row schema) and an empty `nul` Windows artifact.

## 75. Point project at new GitHub repo schedulatorcloud (2026-12-21)
- **What changed:** moved `origin` from `tyl330915/Schedulator2027` to the new `tyl330915/schedulatorcloud` repo; renamed the npm package (`package.json`, `package-lock.json`) to `schedulatorcloud`; renamed the Cloudflare Pages project in `wrangler.toml` to `schedulatorcloud`; updated `CLOUDFLARE_SETUP.md` (repo link, Pages project name, `schedulatorcloud.pages.dev` Access application domain) and the `AGENTS.md` title.
- **Notes:** D1 database name/binding (`schedulator-db`/`DB`), R2 bucket (`schedulator-backups`), and backup Worker name (`schedulator-backup`) are unchanged. Historical references in older `changes.md` entries left intact.

## 76. Cloudflare setup completed: Pages project, Access on prod+previews, fail-closed, backup Worker (2026-12-21)
- **Pages:** created the `schedulatorcloud` Pages project via Direct Upload (`wrangler pages project create schedulatorcloud --production-branch master`) after the dashboard-created project turned out to be a Worker project (its deploy command `wrangler pages deploy .` failed with "Pages project does not exist"). Deployed 113 files + the Functions bundle (`npm run cf:deploy`); production live at https://schedulatorcloud.pages.dev.
- **Access:** team domain `frosty-silence-78d0.cloudflareaccess.com`. Production Access app covers `schedulatorcloud.pages.dev` (AUD `38b335900de5b376be13ef011c446cd052d0f2aa1b850bd27ca925bb984facae`); preview app covers `*.schedulatorcloud.pages.dev` (AUD `4b48153dc9a0fd7c6fec6c78b32115eafb88c785f8b9d7f9e04501d59deebce5`). `ACCESS_AUD` (comma-separated, both tags) and `ACCESS_TEAM_DOMAIN` set for Production **and** Preview via the Pages API, with `fail_open: false` on both (was true; Preview env vars were previously unset). Verified: logged-out requests 302 to Access; authenticated `GET /api/doc?key=COR/courses` returns `404 {"error":"not_found"}` JSON (auth + D1 + permissions all working).
- **Backup Worker:** deployed `schedulator-backup` (`npm run cf:backup:deploy`, cron `0 7 * * *`, D1 `schedulator-db`, R2 `schedulator-backups` bounded; account also has an empty `schedulator` bucket).
- **Docs:** rewrote `CLOUDFLARE_SETUP.md` with the current values/workflow (Direct Upload manual deploys, Restrict previews + production Access app steps, AUD location in current editor, fail-closed, seed/import commands, local-mode switch).
- **Caveat:** the deployed front end still uses browser localforage; Phase 3 (cloud storage adapter + department catalog) follows in the next entry.
