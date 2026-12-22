// One-time import: turn a "schedulator-collated" export (Backup page -> Export All Data)
// into SQL upserts for the Cloudflare D1 `documents` table.
//
//   node scripts/importCollated.js "Schedulator all departments ....json" --out import.sql
//   npx wrangler d1 execute schedulator-db --remote --file=import.sql
//
// Each semester store becomes one <DEPT>/schedule/<Term> snapshot document. Department
// catalogs <DEPT>/courses and <DEPT>/faculty are rebuilt from each department's latest
// term (sanitized: no section counts/sectionNumbers, no assignments/availability/notes).

const fs = require('fs');

const APP_KEYS = ['faculty', 'courses', 'semesterData', 'facultyPreferences'];
const TERM_ORDER = { Spring: 1, Summer: 2, Fall: 3 };

function parseStoreName(name) {
    const m = /^\s*([A-Za-z][A-Za-z0-9_-]{0,15})\s+(Fall|Spring|Summer)\s+(\d{4})\s*$/.exec(String(name || ''));
    if (!m) {
        return null;
    }
    const dept = m[1].toUpperCase();
    const term = m[2] + ' ' + m[3];
    return {
        department: dept,
        term: term,
        year: Number(m[3]),
        order: TERM_ORDER[m[2]],
        key: dept + '/schedule/' + term
    };
}

function sanitizeCourses(list) {
    if (!Array.isArray(list)) {
        return [];
    }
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

function sanitizeFaculty(list) {
    if (!Array.isArray(list)) {
        return [];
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

function sqlQuote(value) {
    return "'" + String(value).replace(/'/g, "''") + "'";
}

function upsertDocumentSql(key, department, kind, jsonValue) {
    return 'INSERT INTO documents (key, department, kind, json, version, updated_by, updated_at)\n' +
        'VALUES (' + sqlQuote(key) + ', ' + sqlQuote(department) + ', ' + sqlQuote(kind) + ', ' +
        sqlQuote(JSON.stringify(jsonValue)) + ', 1, \'import\', strftime(\'%Y-%m-%dT%H:%M:%fZ\', \'now\'))\n' +
        'ON CONFLICT(key) DO UPDATE SET json = excluded.json, version = documents.version + 1, ' +
        'updated_by = \'import\', updated_at = excluded.updated_at;';
}

function isNewer(candidate, current) {
    if (!current) {
        return true;
    }
    if (candidate.year !== current.year) {
        return candidate.year > current.year;
    }
    return candidate.order > current.order;
}

function buildImportSql(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('Import payload must be a JSON object.');
    }
    if (payload._type !== 'schedulator-collated') {
        throw new Error('Not a schedulator-collated export (_type mismatch).');
    }
    if (!payload.stores || typeof payload.stores !== 'object' || Array.isArray(payload.stores)) {
        throw new Error('Import payload is missing stores.');
    }

    const statements = [];
    const masters = {}; // dept -> { courses: {term, list, any}, faculty: {...} }
    const parsedStores = [];

    for (const name of Object.keys(payload.stores)) {
        const parsed = parseStoreName(name);
        if (!parsed) {
            continue;
        }
        const rec = payload.stores[name];
        if (!rec || typeof rec !== 'object' || Array.isArray(rec)) {
            continue;
        }
        const snapshot = {};
        let hasAppKey = false;
        for (const key of APP_KEYS) {
            if (Object.prototype.hasOwnProperty.call(rec, key)) {
                snapshot[key] = rec[key];
                hasAppKey = true;
            }
        }
        if (!hasAppKey) {
            continue;
        }
        parsedStores.push({ parsed: parsed, rec: rec });
        statements.push(upsertDocumentSql(parsed.key, parsed.department, 'schedule', snapshot));
    }

    // Pick the latest term per department for each catalog (prefer non-empty arrays).
    for (const entry of parsedStores) {
        const parsed = entry.parsed;
        const rec = entry.rec;
        if (!masters[parsed.department]) {
            masters[parsed.department] = {};
        }
        const deptMasters = masters[parsed.department];
        for (const catalogKey of ['courses', 'faculty']) {
            if (!Array.isArray(rec[catalogKey])) {
                continue;
            }
            const slot = deptMasters[catalogKey] || (deptMasters[catalogKey] = { nonEmpty: null, any: null });
            const candidate = { term: parsed, list: rec[catalogKey] };
            if (!slot.any || isNewer(parsed, slot.any.term)) {
                slot.any = candidate;
            }
            if (rec[catalogKey].length > 0 && (!slot.nonEmpty || isNewer(parsed, slot.nonEmpty.term))) {
                slot.nonEmpty = candidate;
            }
        }
    }

    for (const dept of Object.keys(masters)) {
        for (const catalogKey of ['courses', 'faculty']) {
            const slot = masters[dept][catalogKey];
            if (!slot) {
                continue;
            }
            const chosen = slot.nonEmpty || slot.any;
            const sanitized = catalogKey === 'courses'
                ? sanitizeCourses(chosen.list)
                : sanitizeFaculty(chosen.list);
            statements.push(upsertDocumentSql(dept + '/' + catalogKey, dept, catalogKey, sanitized));
        }
    }

    return statements.join('\n\n') + '\n';
}

function main(argv) {
    const args = argv.slice(2);
    let input = null;
    let out = null;
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--out' && i + 1 < args.length) {
            out = args[++i];
        } else if (!input) {
            input = args[i];
        }
    }
    if (!input) {
        console.error('Usage: node scripts/importCollated.js <collated-export.json> [--out import.sql]');
        process.exit(1);
    }
    const payload = JSON.parse(fs.readFileSync(input, 'utf8'));
    const sql = buildImportSql(payload);
    if (out) {
        fs.writeFileSync(out, sql, 'utf8');
        console.log('Wrote ' + out + ' (' + sql.length + ' bytes). Apply with:\n  npx wrangler d1 execute schedulator-db --remote --file=' + out);
    } else {
        process.stdout.write(sql);
    }
}

if (require.main === module) {
    try {
        main(process.argv);
    } catch (err) {
        console.error(err && err.message ? err.message : err);
        process.exit(1);
    }
}

module.exports = {
    parseStoreName: parseStoreName,
    sanitizeCourses: sanitizeCourses,
    sanitizeFaculty: sanitizeFaculty,
    buildImportSql: buildImportSql
};
