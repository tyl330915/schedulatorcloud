let currentStore;
let currStore;
let autoBackupTimer = null;
let activePollingStore = null;
let cloudNoticesInstalled = false;

// Migration flag key
const MIGRATION_FLAG = '_sectionNumberingMigrated';

//Floating banner shown when another editor changed the open document (click to reload).
function showCloudBanner(message) {
    if (typeof document === 'undefined' || !document || !document.body) {
        return;
    }
    let el = document.getElementById('cloudRefreshBanner');
    if (!el) {
        el = document.createElement('div');
        el.id = 'cloudRefreshBanner';
        el.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:10000;' +
            'background:#2980b9;color:#fff;padding:8px 14px;border-radius:6px;font:14px sans-serif;' +
            'cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.3)';
        el.title = 'Click to reload';
        el.addEventListener('click', function () { window.location.reload(); });
        document.body.appendChild(el);
    }
    el.textContent = message + ' Click to reload.';
}

function installCloudNotices() {
    if (cloudNoticesInstalled || typeof document === 'undefined') {
        return;
    }
    cloudNoticesInstalled = true;
    document.addEventListener('cloudConflict', function (ev) {
        let d = ev && ev.detail ? ev.detail : {};
        showCloudBanner('Someone else saved first — your last change was not saved.' + (d.updated_by ? ' Latest by ' + d.updated_by + '.' : ''));
    });
    document.addEventListener('cloudUpdated', function (ev) {
        let d = ev && ev.detail ? ev.detail : {};
        showCloudBanner('New changes' + (d.updated_by ? ' from ' + d.updated_by : '') + '.');
    });
}

//Point the whole app at one semester/department: the in-memory globals, the navbar label
//and the storeReady event all stay in lock-step with `name`.
async function openCurrentStore(name) {
    currStore = name;
    if (activePollingStore && typeof activePollingStore.stopPolling === 'function') {
        activePollingStore.stopPolling();
        activePollingStore = null;
    }
    currentStore = openSemesterStore(name);
    storage.activate(currentStore);

    let semesterEl = document.getElementById('currentSemester');
    if (semesterEl) {
        semesterEl.textContent = name || "";
    }

    // Wait for store driver to be ready so normalization wrapper is installed
    await currentStore.ready();

    // === ONE-TIME MIGRATION ===
    await migrateSemesterDataIfNeeded(currentStore, name);
    // ===========================

    //Cloud mode: poll for other editors' saves (~30s) and show a reload banner when seen.
    if (typeof currentStore.startPolling === 'function') {
        currentStore.startPolling(30000);
        activePollingStore = currentStore;
    }

    document.dispatchEvent(new CustomEvent("storeReady", { detail: { name: name } }));

    //Rolling auto-backups: at most one snapshot every 30 minutes, per semester store.
    //Checked on every page open, and again on a timer so a tab left open all day still
    //snapshots. Fire-and-forget so a slow snapshot never delays the page.
    if (typeof scheduleAutoBackup === "function") {
        scheduleAutoBackup(currentStore, name).catch(function(err) {
            console.log("Auto-backup skipped:", err);
        });
        if (!autoBackupTimer) {
            autoBackupTimer = setInterval(function() {
                if (currentStore && currStore) {
                    scheduleAutoBackup(currentStore, currStore).catch(function(err) {
                        console.log("Auto-backup skipped:", err);
                    });
                }
            }, AUTO_BACKUP_INTERVAL_MS);
        }
    }

    return currentStore;
}

// One-time migration for existing semesters to add section numbering
async function migrateSemesterDataIfNeeded(store, storeName) {
    try {
        // Check if already migrated
        let migrated = await store.getItem(MIGRATION_FLAG);
        if (migrated === true) {
            console.log(`[Migration] Already migrated for "${storeName}", skipping.`);
            return;
        }

        console.log(`[Migration] Checking if migration needed for "${storeName}"...`);

        // Use normalized getItem - wrapper already installed by openSemesterStore
        // Check for old format indicators in the data
        let courses = await store.getItem('courses');
        let semData = await store.getItem('semesterData');
        let faculty = await store.getItem('faculty');
        
        let needsMigration = false;
        
        // Check courses: old format has sections > 0 but sectionNumbers empty or missing
        if (Array.isArray(courses)) {
            for (let c of courses) {
                if (c && c.sections > 0 && (!c.sectionNumbers || c.sectionNumbers.length === 0)) {
                    needsMigration = true;
                    break;
                }
            }
        }
        // Check semesterData: old format has currSections with course-level entries (having 'sections' property)
        if (!needsMigration && semData && Array.isArray(semData.currSections) && semData.currSections.length > 0) {
            if (semData.currSections.some(s => s.sections !== undefined && s.sectionNum === undefined)) {
                needsMigration = true;
            }
        }
        // Check faculty: old format has currentCourses with base num (no -NN suffix)
        if (!needsMigration && Array.isArray(faculty)) {
            for (let f of faculty) {
                if (Array.isArray(f.currentCourses)) {
                    for (let cc of f.currentCourses) {
                        if (cc && cc.num && !cc.num.match(/-\d{2}$/)) {
                            needsMigration = true;
                            break;
                        }
                    }
                }
                if (needsMigration) break;
            }
        }
        
        if (!needsMigration) {
            console.log(`[Migration] No migration needed for "${storeName}".`);
            await store.setItem(MIGRATION_FLAG, true);
            return;
        }

        console.log(`[Migration] Migrating semester "${storeName}" to section numbering v2...`);

        // 1. courses already loaded (normalized with sectionNumbers generated if missing)
        // semData already loaded at line 61
        
        // 2. Rebuild semesterData.currSections from courses
        let newCurrSections = [];
        for (let c of courses) {
            if (c.sectionNumbers && c.sectionNumbers.length > 0) {
                for (let i = 0; i < c.sectionNumbers.length; i++) {
                    newCurrSections.push({
                        baseNum: c.num,
                        sectionNum: c.sectionNumbers[i],
                        sectionIndex: i + 1,
                        assignedFaculty: null
                    });
                }
            }
        }
        
        // 3. Update faculty.currentCourses: convert base num to full section num where possible
        // Strategy: for each faculty course with base num, find matching section in newCurrSections
        // that doesn't have assignedFaculty yet, assign it, and use that sectionNum
        // faculty already loaded at line 62
        let sectionAssignmentIndex = {}; // baseNum -> next unassigned section index
        
        for (let f of faculty) {
            if (Array.isArray(f.currentCourses)) {
                for (let cc of f.currentCourses) {
                    if (cc && cc.num && !cc.num.match(/-\d{2}$/)) {
                        let baseNum = cc.num;
                        // Find first unassigned section for this baseNum
                        let sectionIdx = sectionAssignmentIndex[baseNum] || 0;
                        let targetSection = newCurrSections.find((s, idx) => 
                            s.baseNum === baseNum && s.assignedFaculty === null && idx >= sectionIdx
                        );
                        if (targetSection) {
                            targetSection.assignedFaculty = f.lastName + ", " + f.firstName;
                            cc.num = targetSection.sectionNum; // Convert to full section number
                            sectionAssignmentIndex[baseNum] = newCurrSections.indexOf(targetSection) + 1;
                        }
                        // If no unassigned section found, leave as base num (will show as unassigned in UI)
                    }
                }
            }
        }
        
        // 4. Save all migrated data
        await store.setItem('courses', courses);
        await store.setItem('semesterData', {
            ...semData,
            currSections: newCurrSections,
            currSectionCount: newCurrSections.length
        });
        await store.setItem('faculty', faculty);
        
        // 5. Mark migration complete
        await store.setItem(MIGRATION_FLAG, true);
        console.log(`[Migration] Completed for "${storeName}"`);
        
        // Notify UI if on courses page
        document.dispatchEvent(new CustomEvent("migrationComplete", { detail: { storeName } }));
        
    } catch (err) {
        console.error("[Migration] Failed:", err);
        // Don't set flag on failure - will retry next load
    }
}

async function setCurrentStore() {
    currStore = await storage.getSetting('currentStore');
    console.log("value: " + currStore);

    if (currStore) {
        console.log("Saved Store Name exists: " + currStore);
        let store = await openCurrentStore(currStore);
        let keys = await store.keys();
        console.log("saved store keys: " + keys);
        return store;
    }

    currentStore = undefined;
    let semesterEl = document.getElementById('currentSemester');
    if (semesterEl) {
        semesterEl.textContent = "";
    }
    return undefined;
}

//Switch the app to a different department/semester AND remember the choice, so every page
//(each of which resolves its store from the saved `currentStore` key) keeps showing the
//department the user picked instead of the one they came from.
async function switchCurrentStore(name) {
    await storage.setSetting('currentStore', name);
    return openCurrentStore(name);
}

installCloudNotices();
setCurrentStore();