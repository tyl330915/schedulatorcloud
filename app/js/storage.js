//SINGLE STORAGE LAYER. Every read/write of semester data, app settings and local
//preferences goes through this file.
//
//Cloud mode (default whenever the app is served over http/https): each semester store
//"<DEPT> <Semester> <Year>" is one D1 document `<DEPT>/schedule/<Semester> <Year>` whose
//JSON is the whole semester snapshot {faculty, courses, semesterData, facultyPreferences}.
//The department catalogs `<DEPT>/courses` and `<DEPT>/faculty` hold the roster/catalog
//fields only and are auto-maintained from edits; they seed new semesters.
//
//Local mode (file://, tests, or localStorage['schedulator-storage-mode']='local'): the original
//localforage/IndexedDB store. Device-local keys (_autobackup*, _sectionNumberingMigrated),
//settings (currentStore) and the theme always stay local even in cloud mode.
//Loaded immediately after localforage.js, before schema.js / theme.js / currentStorage.js.

const storage = (function () {
    const KNOWN_STORES_KEY = 'schedulator:knownStores';
    const DEFAULT_STORE_DB = 'localforage';
    const STORAGE_MODE_KEY = 'schedulator-storage-mode';
    const FLUSH_DELAY_MS = 250;
    let activeStore = null;
    let storageModeOverride = null;
    const masterCache = {}; // document key -> { exists, json, version }

    function hasLocalStorage() {
        return typeof localStorage !== 'undefined' && localStorage;
    }

    function getLocal(key) {
        try {
            if (!hasLocalStorage()) {
                return null;
            }
            return localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }

    function setLocal(key, value) {
        try {
            if (!hasLocalStorage()) {
                return;
            }
            if (value === null || value === undefined) {
                localStorage.removeItem(key);
            } else {
                localStorage.setItem(key, value);
            }
        } catch (e) { /* private mode etc. */ }
    }

    function cloneJsonValue(value) {
        if (value === undefined) {
            return undefined;
        }
        try {
            return JSON.parse(JSON.stringify(value));
        } catch (e) {
            return value;
        }
    }

    function withCallback(promise, cb) {
        if (typeof cb === 'function') {
            promise.then(
                function (value) { cb(null, value); },
                function (err) {
                    console.log(err);
                    cb(err);
                }
            );
        }
        return promise;
    }

    function rememberStoreName(name) {
        if (!name || typeof name !== 'string') {
            return;
        }
        let names = rememberedStoreNames();
        if (names.indexOf(name) === -1) {
            names.push(name);
            setLocal(KNOWN_STORES_KEY, JSON.stringify(names));
        }
    }

    function rememberedStoreNames() {
        try {
            let raw = getLocal(KNOWN_STORES_KEY);
            let names = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(names)) {
                return [];
            }
            return names.filter(function (n) { return typeof n === 'string' && n; });
        } catch (e) {
            return [];
        }
    }

    //App-wide settings (e.g. currentStore) live in localforage's default instance/database.
    async function getSetting(key) {
        if (typeof localforage === 'undefined' || !localforage) {
            return null;
        }
        return localforage.getItem(key);
    }

    async function setSetting(key, value) {
        if (typeof localforage === 'undefined' || !localforage) {
            return undefined;
        }
        return localforage.setItem(key, value);
    }

    async function getSettingKeys() {
        if (typeof localforage === 'undefined' || !localforage) {
            return [];
        }
        return localforage.keys();
    }

    // ===================== CLOUD MODE =====================

    function isCloudMode() {
        if (storageModeOverride === 'local') {
            return false;
        }
        if (storageModeOverride === 'cloud') {
            return true;
        }
        let forced = getLocal(STORAGE_MODE_KEY);
        if (forced === 'local') {
            return false;
        }
        return typeof fetch === 'function' &&
            typeof location !== 'undefined' && location &&
            /^https?:$/i.test(location.protocol || '');
    }

    function setStorageMode(mode) {
        storageModeOverride = (mode === 'cloud' || mode === 'local') ? mode : null;
    }

    //"<DEPT> <Fall|Spring|Summer> <YYYY>" -> document identity, or null when unparseable.
    function parseStoreName(name) {
        let m = /^\s*([A-Za-z][A-Za-z0-9_-]{0,15})\s+(Fall|Spring|Summer)\s+(\d{4})\s*$/.exec(String(name || ''));
        if (!m) {
            return null;
        }
        let dept = m[1].toUpperCase();
        let term = m[2] + ' ' + m[3];
        return {
            department: dept,
            term: term,
            key: dept + '/schedule/' + term
        };
    }

    function isLocalOnlyKey(key) {
        return typeof key === 'string' && key.charAt(0) === '_';
    }

    function isPlainObject(v) {
        return !!v && typeof v === 'object' && !Array.isArray(v);
    }

    async function fetchDoc(key, options) {
        let res = await fetch('/api/doc?key=' + encodeURIComponent(key), options || { method: 'GET', headers: { accept: 'application/json' } });
        let contentType = '';
        try {
            contentType = res && res.headers && typeof res.headers.get === 'function' ? String(res.headers.get('content-type') || '') : '';
        } catch (e) { /* ignore */ }
        if (res.status === 404) {
            return { exists: false };
        }
        if (!contentType.toLowerCase().includes('application/json')) {
            throw new Error('Unexpected response from server (are you signed in?)');
        }
        let body = null;
        try {
            body = await res.json();
        } catch (e) {
            body = null;
        }
        if (res.status === 200) {
            return {
                exists: true,
                json: body ? body.json : null,
                version: body && typeof body.version === 'number' ? body.version : 0,
                updated_by: body ? body.updated_by || null : null,
                updated_at: body ? body.updated_at || null : null
            };
        }
        return { status: res.status, body: body };
    }

    async function putDoc(key, version, json, options) {
        let res = await fetch('/api/doc?key=' + encodeURIComponent(key), {
            method: 'PUT',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ version: version, json: json }),
            keepalive: !!(options && options.keepalive)
        });
        let contentType = '';
        try {
            contentType = res && res.headers && typeof res.headers.get === 'function' ? String(res.headers.get('content-type') || '') : '';
        } catch (e) { /* ignore */ }
        if (!contentType.toLowerCase().includes('application/json')) {
            throw new Error('Unexpected response from server (are you signed in?)');
        }
        let body = null;
        try {
            body = await res.json();
        } catch (e) {
            body = null;
        }
        return { status: res.status, body: body };
    }

    async function loadMasterDoc(masterKey) {
        if (masterCache[masterKey]) {
            return masterCache[masterKey];
        }
        let doc = await fetchDoc(masterKey);
        let cache = {
            exists: !!doc.exists,
            json: doc.exists ? cloneJsonValue(doc.json) : null,
            version: doc.exists ? doc.version : 0
        };
        masterCache[masterKey] = cache;
        return cache;
    }

    function sanitizeCatalog(key, value, normalizer) {
        let list = normalizer(key, Array.isArray(value) ? value : []);
        if (!Array.isArray(list)) {
            list = [];
        }
        if (key === 'courses') {
            return list.map(function (c) {
                c = c || {};
                return {
                    div: c.div || '',
                    num: c.num || '',
                    title: c.title || '',
                    loc: c.loc || '',
                    method: c.method || c.meth || '',
                    sem: c.sem || ''
                };
            });
        }
        return list.map(function (f) {
            f = f || {};
            return {
                firstName: f.firstName || '',
                lastName: f.lastName || '',
                status: f.status || 'PT',
                email: f.email || ''
            };
        });
    }

    async function mirrorCatalog(dept, key, value, normalizer) {
        let masterKey = dept + '/' + key;
        let sanitized = sanitizeCatalog(key, value, normalizer);
        let cache = await loadMasterDoc(masterKey);
        let existing = (cache.exists && Array.isArray(cache.json)) ? sanitizeCatalog(key, cache.json, normalizer) : null;
        if (existing && JSON.stringify(existing) === JSON.stringify(sanitized)) {
            return;
        }
        let result = await putDoc(masterKey, cache.version, sanitized);
        if (result.status === 409) {
            let fresh = await fetchDoc(masterKey);
            cache = {
                exists: !!fresh.exists,
                json: fresh.exists ? cloneJsonValue(fresh.json) : null,
                version: fresh.exists ? fresh.version : 0
            };
            masterCache[masterKey] = cache;
            result = await putDoc(masterKey, cache.version, sanitized);
        }
        if (result.status !== 200) {
            throw new Error('Catalog save failed: ' + result.status);
        }
        masterCache[masterKey] = {
            exists: true,
            json: cloneJsonValue(result.body ? result.body.json : sanitized),
            version: result.body && typeof result.body.version === 'number' ? result.body.version : cache.version + 1
        };
    }

    function resetCourseForNewTerm(c) {
        c = c || {};
        return {
            div: c.div || '',
            num: c.num || '',
            title: c.title || '',
            loc: c.loc || '',
            method: c.method || c.meth || '',
            sem: c.sem || '',
            sections: 0,
            sectionNumbers: []
        };
    }

    function resetFacultyForNewTerm(f) {
        f = f || {};
        return {
            firstName: f.firstName || '',
            lastName: f.lastName || '',
            status: f.status || 'PT',
            email: f.email || '',
            available: true,
            notes: '',
            currentCourses: []
        };
    }

    function dispatchCloudEvent(type, detail) {
        try {
            if (typeof document !== 'undefined' && document && typeof document.dispatchEvent === 'function') {
                let ev = (typeof CustomEvent === 'function') ? new CustomEvent(type, { detail: detail }) : { type: type, detail: detail };
                document.dispatchEvent(ev);
            }
        } catch (e) { /* ignore */ }
    }

    //Seed one semester store from its department's saved catalogs (resetting per-term fields).
    //Existing schedule documents are never overwritten; missing catalog keys are filled in.
    async function createSemester(name) {
        let parsed = parseStoreName(name);
        if (!parsed || !isCloudMode()) {
            return { created: false, seeded: false };
        }
        let doc = await fetchDoc(parsed.key);
        let coursesCache = await loadMasterDoc(parsed.department + '/courses');
        let facultyCache = await loadMasterDoc(parsed.department + '/faculty');
        let coursesMaster = (coursesCache.exists && Array.isArray(coursesCache.json)) ? coursesCache.json : [];
        let facultyMaster = (facultyCache.exists && Array.isArray(facultyCache.json)) ? facultyCache.json : [];
        let seededCourses = coursesMaster.map(resetCourseForNewTerm);
        let seededFaculty = facultyMaster.map(resetFacultyForNewTerm);

        if (doc.exists) {
            let snapshot = isPlainObject(doc.json) ? cloneJsonValue(doc.json) : {};
            let changed = false;
            if (!Object.prototype.hasOwnProperty.call(snapshot, 'faculty') && seededFaculty.length) {
                snapshot.faculty = seededFaculty;
                changed = true;
            }
            if (!Object.prototype.hasOwnProperty.call(snapshot, 'courses') && seededCourses.length) {
                snapshot.courses = seededCourses;
                changed = true;
            }
            if (changed) {
                try {
                    await putDoc(parsed.key, doc.version, snapshot);
                } catch (e) {
                    console.log('Could not fill missing semester lists:', e);
                }
            }
            return { created: false, existed: true, seeded: false };
        }

        if (!seededCourses.length && !seededFaculty.length) {
            return { created: false, seeded: false };
        }
        let snapshot = {};
        if (seededFaculty.length) {
            snapshot.faculty = seededFaculty;
        }
        if (seededCourses.length) {
            snapshot.courses = seededCourses;
        }
        let result = await putDoc(parsed.key, 0, snapshot);
        if (result.status === 409) {
            return { created: false, existed: true, seeded: false };
        }
        if (result.status !== 200) {
            throw new Error('Could not create semester: ' + result.status);
        }
        return { created: true, seeded: true };
    }

    function openCloudSemesterStore(name, parsed, normalize) {
        const normalizer = typeof normalize === 'function'
            ? normalize
            : function (key, value) { return value; };
        const scheduleKey = parsed.key;
        const dept = parsed.department;
        let localInstance = null;
        let flushPromise = null;
        const state = {
            json: {},
            version: 0,
            updated_by: null,
            updated_at: null,
            loaded: false,
            loadPromise: null,
            dirty: false,
            flushTimer: null,
            catalogDirty: { courses: false, faculty: false },
            pollTimer: null
        };
        rememberStoreName(name);

        function getLocalInstance() {
            if (!localInstance) {
                localInstance = localforage.createInstance({ name: name });
            }
            return localInstance;
        }

        async function loadOnce() {
            let doc = await fetchDoc(scheduleKey);
            if (doc.exists) {
                state.json = isPlainObject(doc.json) ? doc.json : {};
                state.version = doc.version || 1;
                state.updated_by = doc.updated_by || null;
                state.updated_at = doc.updated_at || null;
            } else {
                state.json = {};
                state.version = 0;
                state.updated_by = null;
                state.updated_at = null;
            }
            state.loaded = true;
        }

        function ensureLoaded() {
            if (state.loaded) {
                return Promise.resolve();
            }
            if (!state.loadPromise) {
                state.loadPromise = loadOnce().catch(function (err) {
                    state.loadPromise = null;
                    throw err;
                });
            }
            return state.loadPromise;
        }

        function scheduleFlush() {
            if (state.flushTimer) {
                clearTimeout(state.flushTimer);
            }
            state.flushTimer = setTimeout(function () {
                state.flushTimer = null;
                flush().catch(function () { /* reported via events */ });
            }, FLUSH_DELAY_MS);
        }

        async function flush(options) {
            if (state.flushTimer) {
                clearTimeout(state.flushTimer);
                state.flushTimer = null;
            }
            if (flushPromise) {
                return flushPromise.then(function () {
                    return state.dirty ? flush(options) : undefined;
                });
            }
            const run = (async function () {
                await ensureLoaded();
                while (state.dirty) {
                    state.dirty = false;
                    let snapshot = cloneJsonValue(state.json);
                    let versionSent = state.version;
                    let result = await putDoc(scheduleKey, versionSent, snapshot, options);
                    if (result.status === 200) {
                        state.version = result.body && typeof result.body.version === 'number' ? result.body.version : versionSent + 1;
                        state.updated_by = result.body ? result.body.updated_by || null : null;
                        state.updated_at = result.body ? result.body.updated_at || null : null;
                        let dirtyKeys = [];
                        if (state.catalogDirty.courses) {
                            state.catalogDirty.courses = false;
                            dirtyKeys.push('courses');
                        }
                        if (state.catalogDirty.faculty) {
                            state.catalogDirty.faculty = false;
                            dirtyKeys.push('faculty');
                        }
                        for (let i = 0; i < dirtyKeys.length; i++) {
                            let k = dirtyKeys[i];
                            try {
                                await mirrorCatalog(dept, k, snapshot[k], normalizer);
                            } catch (e) {
                                state.catalogDirty[k] = true;
                                console.log('Department catalog sync failed:', e);
                            }
                        }
                    } else if (result.status === 409) {
                        let body = result.body || {};
                        state.json = isPlainObject(body.json) ? body.json : {};
                        state.version = typeof body.version === 'number' ? body.version : 0;
                        state.updated_by = body.updated_by || null;
                        state.updated_at = body.updated_at || null;
                        state.dirty = false;
                        state.catalogDirty.courses = false;
                        state.catalogDirty.faculty = false;
                        dispatchCloudEvent('cloudConflict', {
                            storeName: name,
                            updated_by: state.updated_by,
                            updated_at: state.updated_at
                        });
                        let err = new Error('Document was changed by someone else.');
                        err.code = 'conflict';
                        err.current = cloneJsonValue(body);
                        throw err;
                    } else {
                        state.dirty = true;
                        let msg = result.body && result.body.message ? ' (' + result.body.message + ')' : '';
                        throw new Error('Save failed: ' + result.status + msg);
                    }
                }
            })();
            flushPromise = run;
            run.then(
                function () { if (flushPromise === run) flushPromise = null; },
                function () { if (flushPromise === run) flushPromise = null; }
            );
            return run;
        }

        async function refresh() {
            if (state.dirty || flushPromise) {
                return false;
            }
            await ensureLoaded();
            let doc = await fetchDoc(scheduleKey);
            if (!doc.exists || (doc.version || 0) <= state.version) {
                return false;
            }
            state.json = isPlainObject(doc.json) ? doc.json : {};
            state.version = doc.version;
            state.updated_by = doc.updated_by || null;
            state.updated_at = doc.updated_at || null;
            dispatchCloudEvent('cloudUpdated', {
                storeName: name,
                updated_by: state.updated_by,
                updated_at: state.updated_at
            });
            return true;
        }

        function startPolling(intervalMs) {
            stopPolling();
            let ms = intervalMs || 30000;
            state.pollTimer = setInterval(function () {
                if (typeof document !== 'undefined' && document && document.visibilityState === 'hidden') {
                    return;
                }
                refresh().catch(function () { /* ignore transient polling errors */ });
            }, ms);
        }

        function stopPolling() {
            if (state.pollTimer) {
                clearInterval(state.pollTimer);
                state.pollTimer = null;
            }
        }

        function getItem(key, cb) {
            const promise = (async function () {
                if (isLocalOnlyKey(key)) {
                    return getLocalInstance().getItem(key);
                }
                await ensureLoaded();
                let raw = Object.prototype.hasOwnProperty.call(state.json, key) ? cloneJsonValue(state.json[key]) : undefined;
                return cloneJsonValue(normalizer(key, raw));
            })();
            return withCallback(promise, cb);
        }

        function setItem(key, value, cb) {
            const promise = (async function () {
                if (isLocalOnlyKey(key)) {
                    return getLocalInstance().setItem(key, value);
                }
                await ensureLoaded();
                let normalized = cloneJsonValue(normalizer(key, value));
                state.json[key] = normalized;
                if (key === 'courses' || key === 'faculty') {
                    state.catalogDirty[key] = true;
                }
                state.dirty = true;
                scheduleFlush();
                return cloneJsonValue(normalized);
            })();
            return withCallback(promise, cb);
        }

        function removeItem(key, cb) {
            const promise = (async function () {
                if (isLocalOnlyKey(key)) {
                    return getLocalInstance().removeItem(key);
                }
                await ensureLoaded();
                if (Object.prototype.hasOwnProperty.call(state.json, key)) {
                    delete state.json[key];
                    state.dirty = true;
                    scheduleFlush();
                }
            })();
            return withCallback(promise, cb);
        }

        function keys(cb) {
            const promise = (async function () {
                await ensureLoaded();
                return Object.keys(state.json).filter(function (k) { return !isLocalOnlyKey(k); });
            })();
            return withCallback(promise, cb);
        }

        return {
            __cloud: true,
            storeName: name,
            scheduleKey: scheduleKey,
            ready: function () { return ensureLoaded(); },
            getItem: getItem,
            setItem: setItem,
            removeItem: removeItem,
            keys: keys,
            clearCache: function () { /* cloud cache is authoritative */ },
            load: function (key) { return getItem(key); },
            save: function (key, data) { return setItem(key, data); },
            remove: function (key) { return removeItem(key); },
            flush: flush,
            refresh: refresh,
            startPolling: startPolling,
            stopPolling: stopPolling
        };
    }

    // ===================== LOCAL MODE (localforage) =====================

    //THE ONE STORE ACCESSOR. Returns a localforage instance whose getItem/setItem keep an
    //in-memory cache (normalized once on first read) and write straight through to storage.
    function openLocalSemesterStore(name, normalize) {
        const instance = localforage.createInstance({ name: name });
        const cache = {};
        const normalizer = typeof normalize === 'function'
            ? normalize
            : function (key, value) { return value; };
        rememberStoreName(name);

        //localforage OVERWRITES an instance's getItem/setItem with the raw driver methods the moment
        //the driver finishes initialising (setDriver -> extendSelfWithDriver -> _extend). That would
        //silently discard the normalising wrappers below, leaving getItem to return the raw value
        //(e.g. null for a missing key instead of []). So install the wrappers only once the driver is
        //ready, capturing the raw methods at that point. Before then localforage's own method stubs
        //queue every call and route it through these wrappers as soon as the driver is ready anyway.
        instance.ready().then(function () {
            const rawGet = instance.getItem.bind(instance);
            const rawSet = instance.setItem.bind(instance);

            instance.getItem = function (key, cb) {
                const read = function (resolve, reject) {
                    try {
                        if (cache.hasOwnProperty(key)) {
                            resolve(cache[key]);
                        } else {
                            rawGet(key).then(function (value) {
                                cache[key] = normalizer(key, value);
                                resolve(cache[key]);
                            }).catch(reject);
                        }
                    } catch (e) {
                        reject(e);
                    }
                };
                if (cb) {
                    try {
                        read(
                            function (value) { cb(null, value); },
                            function (err) {
                                if (err) console.log(err);
                                cb(err);
                            }
                        );
                    } catch (e) {
                        console.log(e);
                        cb(e);
                    }
                } else {
                    return new Promise(read);
                }
            };

            instance.setItem = function (key, value, cb) {
                const flush = function () {
                    cache[key] = normalizer(key, value);
                    return rawSet(key, cache[key]);
                };
                if (cb) {
                    flush().then(
                        function (saved) { cb(null, saved); },
                        function (err) {
                            console.log(err);
                            cb(err);
                        }
                    );
                } else {
                    return flush();
                }
            };
        });

        instance.clearCache = function (key) {
            if (key) {
                delete cache[key];
            } else {
                for (var k in cache) { delete cache[k]; }
            }
        };

        //Preferred names for the same operations; Phase 3 swaps these internals to fetch().
        instance.load = function (key) { return instance.getItem(key); };
        instance.save = function (key, data) { return instance.setItem(key, data); };
        instance.remove = function (key) {
            instance.clearCache(key);
            return instance.removeItem(key);
        };

        return instance;
    }

    function openSemesterStore(name, normalize) {
        if (isCloudMode()) {
            let parsed = parseStoreName(name);
            if (parsed) {
                return openCloudSemesterStore(name, parsed, normalize);
            }
        }
        return openLocalSemesterStore(name, normalize);
    }

    function activate(store) {
        activeStore = store || null;
    }

    function requireActiveStore() {
        if (!activeStore) {
            throw new Error('No active semester store');
        }
        return activeStore;
    }

    async function load(key) {
        return requireActiveStore().getItem(key);
    }

    async function save(key, data) {
        return requireActiveStore().setItem(key, data);
    }

    async function remove(key) {
        const store = requireActiveStore();
        if (typeof store.clearCache === 'function') {
            store.clearCache(key);
        }
        return store.removeItem(key);
    }

    async function keys() {
        return requireActiveStore().keys();
    }

    //All known semester stores: registry + saved currentStore + indexedDB.databases() where supported.
    async function listStoreNames() {
        let names = [];
        function add(n) {
            if (typeof n === 'string' && n && n !== DEFAULT_STORE_DB && names.indexOf(n) === -1) {
                names.push(n);
            }
        }
        rememberedStoreNames().forEach(add);
        try {
            let current = await getSetting('currentStore');
            if (current) {
                add(current);
            }
        } catch (e) { /* ignore */ }
        try {
            if (typeof indexedDB !== 'undefined' && indexedDB && typeof indexedDB.databases === 'function') {
                let dbs = await indexedDB.databases();
                (dbs || []).forEach(function (db) {
                    if (db && db.name) {
                        add(db.name);
                    }
                });
            }
        } catch (e) { /* ignore */ }
        return names;
    }

    function canRawRead() {
        return typeof indexedDB !== 'undefined' && indexedDB && typeof indexedDB.open === 'function';
    }

    //Read only the application keys of one existing IndexedDB database, without creating or
    //upgrading it (so stranger databases on the origin are never touched). Resolves to a record
    //containing at least one app key, or null.
    function rawReadAppKeys(name, appKeys) {
        return new Promise(function (resolve) {
            let settled = false;
            function finish(value) {
                if (!settled) {
                    settled = true;
                    resolve(value);
                }
            }
            let req;
            try {
                req = indexedDB.open(name);
            } catch (e) {
                finish(null);
                return;
            }
            req.onupgradeneeded = function () {
                try { req.transaction.abort(); } catch (e) { /* ignore */ }
                finish(null);
            };
            req.onerror = function () { finish(null); };
            req.onsuccess = function () {
                let db = req.result;
                try {
                    if (!db.objectStoreNames.contains('keyvaluepairs')) {
                        db.close();
                        finish(null);
                        return;
                    }
                    let tx = db.transaction('keyvaluepairs', 'readonly');
                    let store = tx.objectStore('keyvaluepairs');
                    let keysReq = store.getAllKeys();
                    let valsReq = store.getAll();
                    tx.oncomplete = function () {
                        try { db.close(); } catch (e) { /* ignore */ }
                        let keys = keysReq.result || [];
                        let vals = valsReq.result || [];
                        let rec = {};
                        let hasApp = false;
                        for (let i = 0; i < keys.length; i++) {
                            if (appKeys.indexOf(keys[i]) !== -1) {
                                rec[keys[i]] = vals[i];
                                hasApp = true;
                            }
                        }
                        finish(hasApp ? rec : null);
                    };
                    tx.onerror = function () {
                        try { db.close(); } catch (e) { /* ignore */ }
                        finish(null);
                    };
                } catch (e) {
                    try { db.close(); } catch (e2) { /* ignore */ }
                    finish(null);
                }
            };
        });
    }

    //Build the collated "all departments" payload (compatible with collatedImportPlan in schema.js).
    //Only the four Schema.keys are included per store; internal keys (_autobackup*, migration flags)
    //are stripped. Stores without any application key are skipped.
    async function exportAll() {
        const appKeys = (typeof Schema !== 'undefined' && Schema && Array.isArray(Schema.keys)) ? Schema.keys : [];
        const names = await listStoreNames();
        const stores = {};
        const cloud = isCloudMode();
        const useRaw = !cloud && canRawRead();
        for (let i = 0; i < names.length; i++) {
            let name = names[i];
            try {
                let rec = null;
                if (useRaw) {
                    rec = await rawReadAppKeys(name, appKeys);
                } else if (cloud) {
                    let store = openSemesterStore(name);
                    let candidate = {};
                    let hasAppKey = false;
                    let storeKeys = await store.keys();
                    for (let j = 0; j < appKeys.length; j++) {
                        let key = appKeys[j];
                        if (storeKeys && storeKeys.indexOf(key) !== -1) {
                            candidate[key] = await store.getItem(key);
                            hasAppKey = true;
                        }
                    }
                    if (hasAppKey) {
                        rec = candidate;
                    }
                } else {
                    let store = openSemesterStore(name);
                    let storeKeys = await store.keys();
                    let candidate = {};
                    let hasAppKey = false;
                    for (let j = 0; j < appKeys.length; j++) {
                        let key = appKeys[j];
                        if (storeKeys && storeKeys.indexOf(key) !== -1) {
                            candidate[key] = await store.getItem(key);
                            hasAppKey = true;
                        }
                    }
                    if (hasAppKey) {
                        rec = candidate;
                    }
                }
                if (rec) {
                    stores[name] = rec;
                }
            } catch (e) {
                console.log('Skipping store "' + name + '" during export:', e);
            }
        }
        let settings = {};
        try {
            let current = await getSetting('currentStore');
            if (current) {
                settings.currentStore = current;
            }
        } catch (e) { /* ignore */ }
        let theme = getLocal('schedulator-theme');
        if (theme) {
            settings.theme = theme;
        }
        return {
            _type: 'schedulator-collated',
            _timestamp: new Date().toISOString(),
            stores: stores,
            _settings: settings
        };
    }

    return {
        openSemesterStore: openSemesterStore,
        activate: activate,
        load: load,
        save: save,
        remove: remove,
        keys: keys,
        getSetting: getSetting,
        setSetting: setSetting,
        getSettingKeys: getSettingKeys,
        getLocal: getLocal,
        setLocal: setLocal,
        rememberStoreName: rememberStoreName,
        listStoreNames: listStoreNames,
        exportAll: exportAll,
        isCloudMode: isCloudMode,
        setStorageMode: setStorageMode,
        createSemester: createSemester,
        parseStoreName: parseStoreName,
        clearCloudCaches: function () {
            for (let k in masterCache) {
                if (Object.prototype.hasOwnProperty.call(masterCache, k)) {
                    delete masterCache[k];
                }
            }
        }
    };
})();
