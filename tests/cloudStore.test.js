// Tests for the cloud storage adapter in app/js/storage.js (Phase 3):
// store-name -> document-key mapping, snapshot cache/versioning, 409 conflicts,
// auto-maintained department catalogs, semester seeding, and local-only keys.
// Run with: node tests/cloudStore.test.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const root = path.join(__dirname, '..');

function clone(v) {
    return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

// ---- fake Cloudflare Pages Functions API (D1 documents semantics) ----
const docs = {}; // key -> { json, version, updated_by, updated_at }
const calls = []; // { method, key, body }
let currentUser = 'haig330@gmail.com';

function jsonRes(status, body) {
    return {
        status: status,
        ok: status >= 200 && status < 300,
        headers: { get: function (name) { return String(name).toLowerCase() === 'content-type' ? 'application/json; charset=utf-8' : null; } },
        json: async function () { return clone(body); },
        text: async function () { return JSON.stringify(body); }
    };
}

async function fakeFetch(url, options) {
    options = options || {};
    const parsed = new URL(url, 'https://schedulatorcloud.pages.dev');
    const key = parsed.searchParams.get('key');
    const method = String(options.method || 'GET').toUpperCase();
    calls.push({ method: method, key: key, body: options.body ? JSON.parse(options.body) : null });
    if (method === 'GET') {
        const d = docs[key];
        if (!d) {
            return jsonRes(404, { error: 'not_found', message: 'Document not found.', key: key });
        }
        return jsonRes(200, {
            key: key, json: clone(d.json), version: d.version,
            updated_by: d.updated_by || 'tester@example.com', updated_at: d.updated_at || '2026-12-21T00:00:00Z'
        });
    }
    if (method === 'PUT') {
        const body = JSON.parse(options.body);
        const d = docs[key];
        const currentVersion = d ? d.version : 0;
        if (body.version !== currentVersion) {
            if (d) {
                return jsonRes(409, {
                    error: 'conflict', message: 'Document was changed by someone else.',
                    key: key, json: clone(d.json), version: d.version,
                    updated_by: d.updated_by, updated_at: d.updated_at
                });
            }
            return jsonRes(409, {
                error: 'conflict', message: 'Document was changed by someone else.',
                key: key, json: null, version: 0, updated_by: null, updated_at: null
            });
        }
        const saved = {
            json: clone(body.json), version: currentVersion + 1,
            updated_by: currentUser, updated_at: '2026-12-21T00:00:05Z'
        };
        docs[key] = saved;
        return jsonRes(200, {
            key: key, json: clone(saved.json), version: saved.version,
            updated_by: saved.updated_by, updated_at: saved.updated_at
        });
    }
    return jsonRes(405, { error: 'method_not_allowed' });
}

// ---- sandbox ----
const localforageStores = {};
const settings = {};
const localforage = {
    createInstance: function (opts) {
        const name = opts.name;
        if (!localforageStores[name]) localforageStores[name] = { data: {} };
        const s = localforageStores[name];
        return {
            ready: async function () { return true; },
            getItem: async function (k) { return (k in s.data ? clone(s.data[k]) : null); },
            setItem: async function (k, v) { s.data[k] = clone(v); return clone(v); },
            removeItem: async function (k) { delete s.data[k]; },
            keys: async function () { return Object.keys(s.data); }
        };
    },
    getItem: async function (k) { return (k in settings ? clone(settings[k]) : null); },
    setItem: async function (k, v) { settings[k] = clone(v); return v; },
    keys: async function () { return Object.keys(settings); }
};

const localData = {};
const localStorage = {
    getItem: function (k) { return (k in localData ? localData[k] : null); },
    setItem: function (k, v) { localData[k] = String(v); },
    removeItem: function (k) { delete localData[k]; }
};

const events = [];
function FakeCustomEvent(name, opts) {
    this.type = name;
    this.detail = opts && opts.detail;
}
const documentStub = {
    addEventListener: function () {},
    dispatchEvent: function (ev) { events.push({ type: ev.type, detail: ev.detail }); },
    getElementById: function () { return null; },
    createElement: function () { return { style: {}, appendChild: function () {}, remove: function () {}, click: function () {} }; },
    body: { appendChild: function () {} }
};

const sandbox = {
    localforage: localforage,
    localStorage: localStorage,
    indexedDB: { databases: async function () { return [{ name: 'localforage' }]; } },
    document: documentStub,
    CustomEvent: FakeCustomEvent,
    requestAnimationFrame: function () {},
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    console: console,
    fetch: fakeFetch,
    URL: URL,
    location: { protocol: 'https:', reload: function () {} }
};
vm.createContext(sandbox);
function load(rel) {
    vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), sandbox, { filename: rel });
}
load('app/js/storage.js');
load('app/js/schema.js');
const storage = vm.runInContext('storage', sandbox);

let failures = 0;
async function test(name, fn) {
    try { await fn(); console.log('PASS: ' + name); }
    catch (err) { failures++; console.log('FAIL: ' + name); console.log('      ' + (err && err.stack || err)); }
}

function reset() {
    for (const k of Object.keys(docs)) delete docs[k];
    calls.length = 0;
    events.length = 0;
    currentUser = 'haig330@gmail.com';
    for (const k of Object.keys(localforageStores)) delete localforageStores[k];
    for (const k of Object.keys(localData)) delete localData[k];
    if (typeof storage.clearCloudCaches === 'function') storage.clearCloudCaches();
    if (typeof storage.setStorageMode === 'function') storage.setStorageMode(null);
}

function docsOfCalls(method) {
    return calls.filter(function (c) { return c.method === method; });
}

(async function () {
    await test('isCloudMode is true when fetch + https location exist', async function () {
        assert.strictEqual(storage.isCloudMode(), true);
        storage.setStorageMode('local');
        assert.strictEqual(storage.isCloudMode(), false);
        storage.setStorageMode('cloud');
        assert.strictEqual(storage.isCloudMode(), true);
        storage.setStorageMode(null);
    });

    await test('loads existing schedule doc, maps store name, normalizes, no PUT', async function () {
        reset();
        docs['COR/schedule/Fall 2027'] = {
            json: {
                courses: [{ num: 'COR-110', title: 'Intro', sections: 2 }],
                faculty: [{ firstName: 'Ada', lastName: 'Lovelace' }],
                semesterData: { currProf: 'Ada' },
                facultyPreferences: [{ prefEmail: 'ada@example.com' }]
            },
            version: 4, updated_by: 'someone@example.com', updated_at: '2026-12-20T00:00:00Z'
        };
        const store = storage.openSemesterStore('COR Fall 2027', sandbox.normalizeByKey);
        await store.ready();
        const courses = await store.getItem('courses');
        assert.strictEqual(courses[0].sectionNumbers.join(','), 'COR-110-01,COR-110-02');
        assert.strictEqual(courses[0].title, 'Intro');
        const faculty = await store.getItem('faculty');
        assert.strictEqual(faculty[0].lastName, 'Lovelace');
        assert.strictEqual(faculty[0].currentCourses.length, 0);
        assert.ok((await store.keys()).indexOf('courses') !== -1);
        assert.strictEqual(docsOfCalls('PUT').length, 0);
        assert.strictEqual(docsOfCalls('GET')[0].key, 'COR/schedule/Fall 2027');
    });

    await test('missing doc returns normalized defaults and creates on first save', async function () {
        reset();
        const store = storage.openSemesterStore('COR Spring 2027', sandbox.normalizeByKey);
        assert.strictEqual(JSON.stringify(await store.getItem('faculty')), '[]');
        assert.strictEqual(JSON.stringify(await store.getItem('courses')), '[]');
        const sd = await store.getItem('semesterData');
        assert.strictEqual(sd.registrarMaxPerTimePeriod, 5);
        assert.strictEqual(docsOfCalls('PUT').length, 0);

        await store.setItem('courses', [{ num: 'COR-100', title: 'A', sections: 1 }]);
        await store.setItem('faculty', [{ firstName: 'Grace', lastName: 'Hopper' }]);
        await store.flush();

        const put = docsOfCalls('PUT').filter(function (c) { return c.key === 'COR/schedule/Spring 2027'; })[0];
        assert.ok(put, 'schedule doc PUT happened');
        assert.strictEqual(put.body.version, 0);
        assert.strictEqual(put.body.json.courses[0].sectionNumbers[0], 'COR-100-01');
        assert.strictEqual(put.body.json.faculty[0].lastName, 'Hopper');
        assert.strictEqual(docs['COR/schedule/Spring 2027'].version, 1);

        // second save sends version 1 -> 2
        await store.setItem('faculty', [{ firstName: 'Grace', lastName: 'Hopper' }, { firstName: 'Alan', lastName: 'Turing' }]);
        await store.flush();
        const puts = docsOfCalls('PUT').filter(function (c) { return c.key === 'COR/schedule/Spring 2027'; });
        assert.strictEqual(puts.length, 2);
        assert.strictEqual(puts[1].body.version, 1);
        assert.strictEqual(docs['COR/schedule/Spring 2027'].version, 2);
    });

    await test('callback style still works', async function () {
        reset();
        docs['COR/schedule/Fall 2027'] = { json: { courses: [{ num: 'COR-110', title: 'X' }] }, version: 1 };
        const store = storage.openSemesterStore('COR Fall 2027', sandbox.normalizeByKey);
        const value = await new Promise(function (resolve, reject) {
            store.getItem('courses', function (err, v) { return err ? reject(err) : resolve(v); });
        });
        assert.strictEqual(value[0].num, 'COR-110');
    });

    await test('409 conflict reloads server copy and dispatches cloudConflict', async function () {
        reset();
        docs['COR/schedule/Fall 2027'] = { json: { courses: [{ num: 'COR-110', title: 'Original' }] }, version: 2, updated_by: 'a@example.com' };
        const store = storage.openSemesterStore('COR Fall 2027', sandbox.normalizeByKey);
        await store.ready();
        // someone else saves first
        docs['COR/schedule/Fall 2027'] = {
            json: { courses: [{ num: 'COR-110', title: 'Changed elsewhere' }] },
            version: 3, updated_by: 'b@example.com', updated_at: '2026-12-21T00:01:00Z'
        };
        await store.setItem('courses', [{ num: 'COR-110', title: 'Mine' }]);
        let failed = false;
        try { await store.flush(); } catch (e) { failed = true; }
        assert.strictEqual(failed, true, 'flush rejects on conflict');
        const conflict = events.filter(function (e) { return e.type === 'cloudConflict'; })[0];
        assert.ok(conflict, 'cloudConflict dispatched');
        assert.strictEqual(conflict.detail.updated_by, 'b@example.com');
        const courses = await store.getItem('courses');
        assert.strictEqual(courses[0].title, 'Changed elsewhere');
        assert.strictEqual(docs['COR/schedule/Fall 2027'].version, 3, 'server copy untouched');
        // next save uses version 3
        await store.setItem('courses', [{ num: 'COR-110', title: 'Mine again' }]);
        await store.flush();
        assert.strictEqual(docs['COR/schedule/Fall 2027'].version, 4);
    });

    await test('catalog docs are sanitized and mirrored only when roster/catalog changes', async function () {
        reset();
        const store = storage.openSemesterStore('COR Fall 2027', sandbox.normalizeByKey);
        await store.setItem('courses', [
            { div: 'COR', num: 'COR-110', title: 'Intro', loc: 'Room 1', method: 'In Person', sem: 'Fall 2027', sections: 3 },
            { div: 'COR', num: 'COR-200', title: 'Next', sections: 1 }
        ]);
        await store.setItem('faculty', [
            { firstName: 'Ada', lastName: 'Lovelace', status: 'FT', email: 'ada@example.com', available: false, notes: 'x', currentCourses: [] }
        ]);
        await store.flush();

        const masterCourses = docsOfCalls('PUT').filter(function (c) { return c.key === 'COR/courses'; });
        assert.strictEqual(masterCourses.length, 1, 'courses catalog PUT once');
        assert.strictEqual(masterCourses[0].body.version, 0);
        const mc = masterCourses[0].body.json;
        assert.deepStrictEqual(mc[0], { div: 'COR', num: 'COR-110', title: 'Intro', loc: 'Room 1', method: 'In Person', sem: 'Fall 2027' });
        assert.strictEqual(mc[0].sections, undefined);
        assert.strictEqual(mc[0].sectionNumbers, undefined);

        const masterFaculty = docsOfCalls('PUT').filter(function (c) { return c.key === 'COR/faculty'; });
        assert.strictEqual(masterFaculty.length, 1, 'faculty catalog PUT once');
        assert.deepStrictEqual(masterFaculty[0].body.json, [
            { firstName: 'Ada', lastName: 'Lovelace', status: 'FT', email: 'ada@example.com' }
        ]);

        // assignment-only change: faculty currentCourses changes, roster does not -> no new catalog PUT
        await store.setItem('faculty', [
            { firstName: 'Ada', lastName: 'Lovelace', status: 'FT', email: 'ada@example.com', available: true,
              currentCourses: [{ num: 'COR-110-01', days: 'M', time: '9:00', method: 'In Person', perWeek: 1 }] }
        ]);
        await store.setItem('courses', [
            { div: 'COR', num: 'COR-110', title: 'Intro', loc: 'Room 1', method: 'In Person', sem: 'Fall 2027', sections: 1 },
            { div: 'COR', num: 'COR-200', title: 'Next', sections: 1 }
        ]);
        await store.flush();
        assert.strictEqual(docsOfCalls('PUT').filter(function (c) { return c.key === 'COR/faculty'; }).length, 1, 'no extra faculty catalog PUT');
        assert.strictEqual(docsOfCalls('PUT').filter(function (c) { return c.key === 'COR/courses'; }).length, 1, 'no extra courses catalog PUT');
        assert.strictEqual(docs['COR/schedule/Fall 2027'].json.faculty[0].currentCourses.length, 1, 'snapshot still saved');

        // roster change -> catalog PUT with fresh version 1
        await store.setItem('faculty', [
            { firstName: 'Ada', lastName: 'Lovelace', status: 'FT', email: 'ada@example.com' },
            { firstName: 'Alan', lastName: 'Turing', status: 'PT', email: 'alan@example.com' }
        ]);
        await store.flush();
        const facPuts = docsOfCalls('PUT').filter(function (c) { return c.key === 'COR/faculty'; });
        assert.strictEqual(facPuts.length, 2);
        assert.strictEqual(facPuts[1].body.version, 1);
        assert.strictEqual(facPuts[1].body.json.length, 2);
    });

    await test('createSemester seeds a new term from the target department catalogs (resetting term fields)', async function () {
        reset();
        docs['COR/courses'] = { json: [{ div: 'COR', num: 'COR-110', title: 'Intro', loc: 'R1', method: 'In Person', sem: 'Fall 2027' }], version: 2 };
        docs['COR/faculty'] = { json: [{ firstName: 'Ada', lastName: 'Lovelace', status: 'FT', email: 'ada@example.com' }, { firstName: 'Alan', lastName: 'Turing', status: 'PT', email: 'alan@example.com' }], version: 5 };
        docs['EHS/courses'] = { json: [{ div: 'EHS', num: 'EHS-100', title: 'Other dept' }], version: 1 };

        const result = await storage.createSemester('COR Spring 2028');
        assert.strictEqual(result.created, true);
        const doc = docs['COR/schedule/Spring 2028'];
        assert.ok(doc, 'schedule doc created');
        assert.strictEqual(doc.json.courses.length, 1);
        assert.strictEqual(doc.json.courses[0].num, 'COR-110');
        assert.strictEqual(doc.json.courses[0].sections, 0);
        assert.deepStrictEqual(doc.json.courses[0].sectionNumbers, []);
        assert.strictEqual(doc.json.faculty.length, 2);
        assert.deepStrictEqual(doc.json.faculty[0].currentCourses, []);
        assert.strictEqual(doc.json.faculty[0].available, true);
        assert.strictEqual(doc.json.faculty[0].notes, '');

        // existing schedule doc is not overwritten
        const again = await storage.createSemester('COR Spring 2028');
        assert.strictEqual(again.created, false);
        assert.strictEqual(again.existed, true);
        assert.strictEqual(docs['COR/schedule/Spring 2028'].version, 1);

        // different department seeds from its own catalog (EHS)
        const ehs = await storage.createSemester('EHS Fall 2028');
        assert.strictEqual(ehs.created, true);
        assert.strictEqual(docs['EHS/schedule/Fall 2028'].json.courses[0].num, 'EHS-100');
        assert.strictEqual(docs['EHS/schedule/Fall 2028'].json.faculty, undefined);
    });

    await test('createSemester with no catalogs leaves the doc uncreated', async function () {
        reset();
        const result = await storage.createSemester('CCM Fall 2028');
        assert.strictEqual(result.created, false);
        assert.strictEqual(result.seeded, false);
        assert.strictEqual(docs['CCM/schedule/Fall 2028'], undefined);
    });

    await test('createSemester fills missing catalog keys in an existing doc', async function () {
        reset();
        docs['COR/courses'] = { json: [{ div: 'COR', num: 'COR-110', title: 'Intro' }], version: 1 };
        docs['COR/faculty'] = { json: [{ firstName: 'Ada', lastName: 'Lovelace' }], version: 1 };
        docs['COR/schedule/Fall 2027'] = { json: { semesterData: { currProf: 'Ada' } }, version: 3 };
        const result = await storage.createSemester('COR Fall 2027');
        assert.strictEqual(result.created, false);
        assert.strictEqual(result.existed, true);
        const doc = docs['COR/schedule/Fall 2027'];
        assert.strictEqual(doc.version, 4);
        assert.strictEqual(doc.json.courses.length, 1);
        assert.strictEqual(doc.json.faculty.length, 1);
        assert.strictEqual(doc.json.semesterData.currProf, 'Ada');
    });

    await test('local-only keys stay in localforage and never trigger cloud PUT', async function () {
        reset();
        const store = storage.openSemesterStore('COR Fall 2027', sandbox.normalizeByKey);
        await store.setItem('_sectionNumberingMigrated', true);
        await store.setItem('_autobackup:2026-12-21T00:00:00', { courses: [] });
        await store.flush();
        assert.strictEqual(docsOfCalls('PUT').length, 0);
        assert.strictEqual(await store.getItem('_sectionNumberingMigrated'), true);
        assert.ok(await store.getItem('_autobackup:2026-12-21T00:00:00'));
        assert.ok(localforageStores['COR Fall 2027'], 'local instance used');
    });

    await test('refresh picks up newer server version and dispatches cloudUpdated', async function () {
        reset();
        docs['COR/schedule/Fall 2027'] = { json: { courses: [{ num: 'COR-110', title: 'Old' }] }, version: 1, updated_by: 'a@example.com' };
        const store = storage.openSemesterStore('COR Fall 2027', sandbox.normalizeByKey);
        await store.ready();
        docs['COR/schedule/Fall 2027'] = {
            json: { courses: [{ num: 'COR-110', title: 'New' }] },
            version: 2, updated_by: 'b@example.com', updated_at: '2026-12-21T00:02:00Z'
        };
        const changed = await store.refresh();
        assert.strictEqual(changed, true);
        assert.strictEqual((await store.getItem('courses'))[0].title, 'New');
        const ev = events.filter(function (e) { return e.type === 'cloudUpdated'; })[0];
        assert.ok(ev, 'cloudUpdated dispatched');
        assert.strictEqual(ev.detail.updated_by, 'b@example.com');
        // same version -> no event / false
        events.length = 0;
        assert.strictEqual(await store.refresh(), false);
        assert.strictEqual(events.filter(function (e) { return e.type === 'cloudUpdated'; }).length, 0);
    });

    await test('non-http or unparseable store names fall back to localforage', async function () {
        reset();
        const prevLocation = sandbox.location;
        sandbox.location = { protocol: 'file:' };
        try {
            assert.strictEqual(storage.isCloudMode(), false);
            const store = storage.openSemesterStore('COR Fall 2027', sandbox.normalizeByKey);
            await new Promise(function (r) { setTimeout(r, 0); });
            await store.setItem('courses', [{ num: 'COR-110', title: 'Local' }]);
            assert.strictEqual(await store.getItem('courses').then(function (x) { return x[0].title; }), 'Local');
            assert.strictEqual(docsOfCalls('PUT').length, 0);
        } finally {
            sandbox.location = prevLocation;
        }
    });

    if (failures) {
        console.log('\n' + failures + ' test(s) failed.');
        process.exit(1);
    }
    console.log('\nAll cloudStore tests passed.');
})();
