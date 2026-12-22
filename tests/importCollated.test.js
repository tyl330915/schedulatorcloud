// Tests for the one-time collated-export -> D1 import SQL generator
// (scripts/importCollated.js). Runs the generated SQL against a real SQLite
// database (node:sqlite) with the actual migration applied.
// Run with: node tests/importCollated.test.js

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { DatabaseSync } = require('node:sqlite');

const root = path.join(__dirname, '..');
const { buildImportSql } = require(path.join(root, 'scripts', 'importCollated.js'));

let failures = 0;
function test(name, fn) {
    try { fn(); console.log('PASS: ' + name); }
    catch (err) { failures++; console.log('FAIL: ' + name); console.log('      ' + (err && err.stack || err)); }
}

function freshDb() {
    const db = new DatabaseSync(':memory:');
    db.exec(fs.readFileSync(path.join(root, 'migrations', '0001_initial.sql'), 'utf8'));
    return db;
}

const fixture = {
    _type: 'schedulator-collated',
    _timestamp: '2026-12-21T00:00:00.000Z',
    stores: {
        'COR Fall 2027': {
            courses: [
                { div: 'COR', num: 'COR-110', title: "O'Brien Intro", loc: 'R1', method: 'In Person', sem: 'Fall 2027', sections: 2, sectionNumbers: ['COR-110-01', 'COR-110-02'] },
                { div: 'COR', num: 'COR-200', title: 'Old course', sections: 1, sectionNumbers: ['COR-200-01'] }
            ],
            faculty: [
                { firstName: 'Ada', lastName: 'Lovelace', status: 'FT', email: 'ada@example.com', available: true, notes: 'fall note', currentCourses: [{ num: 'COR-110-01', days: 'M', time: '9:00', method: 'In Person', perWeek: 1 }] }
            ],
            semesterData: { currProf: 'Ada', currSections: [{ baseNum: 'COR-110', sectionNum: 'COR-110-01' }] },
            facultyPreferences: [{ prefEmail: 'ada@example.com' }]
        },
        'COR Spring 2028': {
            courses: [
                { div: 'COR', num: 'COR-110', title: "O'Brien Intro", loc: 'R2', method: 'In Person', sem: 'Spring 2028', sections: 3, sectionNumbers: ['COR-110-01', 'COR-110-02', 'COR-110-03'] },
                { div: 'COR', num: 'COR-300', title: 'New course', sections: 0, sectionNumbers: [] }
            ],
            faculty: [
                { firstName: 'Ada', lastName: 'Lovelace', status: 'FT', email: 'ada@example.com', available: false, notes: 'spring note', currentCourses: [] },
                { firstName: 'Alan', lastName: 'Turing', status: 'PT', email: 'alan@example.com', currentCourses: [] }
            ],
            semesterData: { currProf: 'Ada' },
            facultyPreferences: []
        },
        'EHS Fall 2027': {
            courses: [{ div: 'EHS', num: 'EHS-100', title: 'Env', sections: 1, sectionNumbers: ['EHS-100-01'] }],
            faculty: [{ firstName: 'Rachel', lastName: 'Carson', status: 'FT', email: 'rachel@example.com', currentCourses: [] }],
            semesterData: { currProf: 'Rachel' },
            facultyPreferences: []
        },
        '_weird keys ignored?': { courses: [] },
        'BAD': { courses: [] }
    }
};

let sql;
test('generates SQL for valid stores and skips unparseable names', function () {
    sql = buildImportSql(fixture);
    assert.ok(sql.indexOf("'COR/schedule/Fall 2027'") !== -1);
    assert.ok(sql.indexOf("'COR/schedule/Spring 2028'") !== -1);
    assert.ok(sql.indexOf("'EHS/schedule/Fall 2027'") !== -1);
    assert.ok(sql.indexOf('_weird keys ignored?') === -1);
});

test('executes against migrated schema and writes schedule snapshots', function () {
    const db = freshDb();
    db.exec(sql);
    const fall = db.prepare('SELECT * FROM documents WHERE key = ?').get('COR/schedule/Fall 2027');
    assert.strictEqual(fall.department, 'COR');
    assert.strictEqual(fall.kind, 'schedule');
    assert.strictEqual(fall.version, 1);
    assert.strictEqual(fall.updated_by, 'import');
    const json = JSON.parse(fall.json);
    assert.strictEqual(json.courses.length, 2);
    assert.strictEqual(json.courses[0].title, "O'Brien Intro");
    assert.deepStrictEqual(json.courses[0].sectionNumbers, ['COR-110-01', 'COR-110-02']);
    assert.strictEqual(json.faculty[0].currentCourses.length, 1);
    assert.strictEqual(json.semesterData.currProf, 'Ada');
    assert.strictEqual(json.facultyPreferences.length, 1);

    const ehs = db.prepare('SELECT * FROM documents WHERE key = ?').get('EHS/schedule/Fall 2027');
    assert.strictEqual(ehs.department, 'EHS');
    assert.strictEqual(JSON.parse(ehs.json).courses[0].num, 'EHS-100');
});

test('department catalogs come from the latest term and strip term fields', function () {
    const db = freshDb();
    db.exec(sql);
    const courses = db.prepare('SELECT * FROM documents WHERE key = ?').get('COR/courses');
    const faculty = db.prepare('SELECT * FROM documents WHERE key = ?').get('COR/faculty');
    assert.ok(courses, 'COR/courses created');
    assert.ok(faculty, 'COR/faculty created');
    assert.strictEqual(courses.department, 'COR');
    assert.strictEqual(courses.kind, 'courses');
    assert.strictEqual(faculty.kind, 'faculty');
    const c = JSON.parse(courses.json);
    assert.deepStrictEqual(c.map(function (x) { return x.num; }), ['COR-110', 'COR-300']);
    assert.deepStrictEqual(c[0], { div: 'COR', num: 'COR-110', title: "O'Brien Intro", loc: 'R2', method: 'In Person', sem: 'Spring 2028' });
    assert.strictEqual(c[0].sections, undefined);
    assert.strictEqual(c[0].sectionNumbers, undefined);
    const f = JSON.parse(faculty.json);
    assert.deepStrictEqual(f, [
        { firstName: 'Ada', lastName: 'Lovelace', status: 'FT', email: 'ada@example.com' },
        { firstName: 'Alan', lastName: 'Turing', status: 'PT', email: 'alan@example.com' }
    ]);
    // other department master
    const ehsCourses = JSON.parse(db.prepare('SELECT json FROM documents WHERE key = ?').get('EHS/courses').json);
    assert.strictEqual(ehsCourses[0].num, 'EHS-100');
    assert.strictEqual(ehsCourses[0].sections, undefined);
});

test('re-running the import bumps versions and updates json', function () {
    const db = freshDb();
    db.exec(sql);
    const second = buildImportSql({
        _type: 'schedulator-collated',
        stores: { 'COR Fall 2027': { courses: [{ div: 'COR', num: 'COR-999', title: 'Updated' }] } }
    });
    db.exec(second);
    const fall = db.prepare('SELECT * FROM documents WHERE key = ?').get('COR/schedule/Fall 2027');
    assert.strictEqual(fall.version, 2);
    assert.strictEqual(JSON.parse(fall.json).courses[0].num, 'COR-999');
    const master = db.prepare('SELECT * FROM documents WHERE key = ?').get('COR/courses');
    assert.strictEqual(master.version, 2);
    assert.strictEqual(JSON.parse(master.json)[0].num, 'COR-999');
});

test('invalid payload throws', function () {
    assert.throws(function () { buildImportSql(null); });
    assert.throws(function () { buildImportSql({ _type: 'other', stores: {} }); });
});

if (failures) {
    console.log('\n' + failures + ' test(s) failed.');
    process.exit(1);
}
console.log('\nAll importCollated tests passed.');
