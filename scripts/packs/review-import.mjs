#!/usr/bin/env node
/**
 * Write a licensed reviewer's decisions from review/<exam>.csv back into content/banks/<exam>/.
 *
 *   npm run packs:review-import -- --exam rex-pn --reviewer RN-001 --file review/rex-pn.csv [--date 2026-12-10] [--dry-run]
 *
 * decision: approve | changes | reject (also a / c / r; blank rows are skipped). "changes" and "reject" need a note.
 * approve → status "approved", reviewerId, reviewedAt; the reviewer's note (or null) replaces the author's note.
 * changes / reject → that status, with the reviewer's note; the author revises (and bumps version) or drops the item.
 * The reviewer must be listed in content/packs/reviewers.json. A row whose version no longer matches the bank (the
 * item was edited after export) is refused, so nobody approves text they did not see. Nothing is written if any row
 * has an error. Run `npm run packs:qa` afterwards.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d; };
const exam = arg('exam'), reviewer = arg('reviewer'), file = arg('file');
const date = arg('date', new Date().toISOString().slice(0, 10));
const dry = process.argv.includes('--dry-run');
const fail = (m) => { console.error(m); process.exit(1); };
if (!['nacc-psw', 'rex-pn', 'nclex-rn'].includes(exam)) fail('--exam must be nacc-psw, rex-pn or nclex-rn');
if (!reviewer) fail('--reviewer is required (an id from content/packs/reviewers.json)');
if (!file || !fs.existsSync(file)) fail('--file must point to the reviewed CSV');
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail('--date must be YYYY-MM-DD');

const reviewersPath = path.join(ROOT, 'content/packs/reviewers.json');
const reviewers = fs.existsSync(reviewersPath) ? JSON.parse(fs.readFileSync(reviewersPath, 'utf8')) : [];
if (!reviewers.some((r) => r.id === reviewer)) fail(`Reviewer ${reviewer} is not in content/packs/reviewers.json. Add them (id, name, credential, registration number, regulator) first.`);

/** RFC 4180 CSV, with the delimiter detected from the header (Excel in French locales saves with ";"). */
function parseCsv(text) {
    text = text.replace(/^﻿/, '');
    const first = text.split(/\r?\n/, 1)[0];
    const d = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (q) {
            if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
        } else if (ch === '"') q = true;
        else if (ch === d) { row.push(cell); cell = ''; }
        else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim()));
}

const [head, ...data] = parseCsv(fs.readFileSync(file, 'utf8'));
const col = (name) => { const i = head.map((h) => h.trim().toLowerCase()).indexOf(name); if (i < 0) fail(`CSV has no "${name}" column`); return i; };
const cId = col('id'), cVer = col('version'), cDec = col('decision'), cNote = col('note');
const DEC = { approve: 'approved', approved: 'approved', a: 'approved', changes: 'changes', change: 'changes', c: 'changes', reject: 'rejected', rejected: 'rejected', r: 'rejected' };

const dir = path.join(ROOT, 'content/banks', exam);
const banks = new Map(); // file -> items
const byId = new Map();
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json') && !x.startsWith('cases-')).sort()) {
    const items = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    banks.set(f, items);
    for (const it of items) byId.set(it.id, { it, f });
}

const errors = [], changed = new Set(), tally = { approved: 0, changes: 0, rejected: 0, skipped: 0 };
data.forEach((r, n) => {
    const line = n + 2, id = (r[cId] || '').trim(), raw = (r[cDec] || '').trim().toLowerCase(), note = (r[cNote] || '').trim();
    if (!raw) { tally.skipped++; return; }
    const status = DEC[raw];
    if (!status) return errors.push(`line ${line} (${id}): decision "${raw}" is not approve, changes or reject`);
    const hit = byId.get(id);
    if (!hit) return errors.push(`line ${line}: no item ${id} in ${exam}`);
    if (String(hit.it.version) !== (r[cVer] || '').trim()) return errors.push(`line ${line} (${id}): exported at version ${r[cVer]}, bank is now version ${hit.it.version}. Re-export and review the current text.`);
    if (status !== 'approved' && !note) return errors.push(`line ${line} (${id}): "${raw}" needs a note saying what to fix`);
    hit.it.review = { status, reviewerId: reviewer, reviewedAt: date, notes: note || null };
    changed.add(hit.f); tally[status]++;
});

if (errors.length) { console.error(`${errors.length} problem(s); nothing was written:\n- ${errors.join('\n- ')}`); process.exit(1); }
if (!dry) for (const f of changed) fs.writeFileSync(path.join(dir, f), JSON.stringify(banks.get(f), null, 2) + '\n');
console.log(`${dry ? '[dry run] ' : ''}${exam}: ${tally.approved} approved, ${tally.changes} changes, ${tally.rejected} rejected, ${tally.skipped} left undecided; ${changed.size} file(s) ${dry ? 'would change' : 'updated'}. Next: npm run packs:qa`);
