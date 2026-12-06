#!/usr/bin/env node
/**
 * Pack A content QA (docs/packs/AUTHORING.md). Validates every item in content/banks/<exam>/*.json:
 * structure per item type, a rationale for every option/row/blank/segment, a blueprint category, a public reference,
 * required locales, unique IDs and stems, and reviewer sign-off on approved items. Exit 1 on any error.
 *
 *   node scripts/packs/qa.mjs                 # all exams
 *   node scripts/packs/qa.mjs --exam rex-pn   # one exam
 *   node scripts/packs/qa.mjs --file content/banks/rex-pn/pharmacology-01.json   # one file (for authors)
 *   node scripts/packs/qa.mjs --json          # machine-readable summary
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const onlyExam = opt('exam');
const onlyFile = opt('file');
const asJson = args.includes('--json');

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const reviewersPath = path.join(ROOT, 'content/packs/reviewers.json');
const reviewers = fs.existsSync(reviewersPath) ? readJson(reviewersPath) : [];
const reviewerIds = new Set(reviewers.map((r) => r.id));

const TYPES = ['mcq', 'sata', 'ordered', 'matrix', 'cloze', 'highlight', 'bowtie', 'calc'];
const NCJMM = ['recognize-cues', 'analyze-cues', 'prioritize-hypotheses', 'generate-solutions', 'take-action', 'evaluate-outcomes'];
const STATUSES = ['draft', 'approved', 'rejected', 'changes'];
// Sources that must never be cited (question banks, exam owners' sample items, homework sites).
const BLOCKED_HOSTS = ['uworld.com', 'kaptest.com', 'kaplan', 'archerreview.com', 'atitesting.com', 'evolve.elsevier.com', 'hesi', 'nurseslabs.com', 'registerednursing.org', 'simplenursing.com', 'picmonic.com', 'quizlet.com', 'brainscape.com', 'studocu.com', 'coursehero.com', 'chegg.com', 'nclex.com', 'rexpn.com', 'ncsbn.org', 'mometrix', 'test-guide.com', 'practicequiz.com', 'nursing.com', 'lecturio.com'];
const BANNED_WORDS = [/\brecalled\b/i, /actual (nclex|exam) question/i, /real exam question/i, /guarantee/i];

let errors = 0; let warnings = 0;
const log = [];
const err = (where, msg) => { errors++; log.push(`✗ ${where}: ${msg}`); };
const warn = (where, msg) => { warnings++; log.push(`! ${where}: ${msg}`); };

const exams = fs.readdirSync(path.join(ROOT, 'content/exams')).filter((f) => f.endsWith('.json')).map((f) => readJson(path.join(ROOT, 'content/exams', f)));
const summary = {};

for (const exam of exams) {
    if (onlyExam && exam.id !== onlyExam) continue;
    const bp = readJson(path.join(ROOT, 'content/blueprints', `${exam.blueprint}.json`));
    const cats = new Set(bp.categories.map((c) => c.id));
    const locales = exam.requiredLocales;
    const dir = path.join(ROOT, 'content/banks', exam.id);
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
    const ids = new Set(); const stems = new Map(); const caseIds = new Set(); const caseUse = new Map();
    const s = summary[exam.id] = { items: 0, approved: 0, draft: 0, rejected: 0, changes: 0, byCategory: {}, byType: {}, target: exam.launch.targetItems, minApproved: exam.launch.minApprovedItems };

    // Cases first so items can reference them.
    for (const f of files.filter((x) => x.startsWith('cases-'))) {
        let arr; try { arr = readJson(path.join(dir, f)); } catch (e) { err(`${exam.id}/${f}`, `invalid JSON: ${e.message}`); continue; }
        for (const c of arr) {
            const w = `${exam.id}/${f}#${c.id}`;
            if (!c.id || !/^[a-z0-9-]+$/.test(c.id)) err(w, 'case id missing/invalid');
            if (caseIds.has(c.id)) err(w, 'duplicate case id');
            caseIds.add(c.id);
            checkL(w, 'title', c.title, locales);
            if (!Array.isArray(c.tabs) || !c.tabs.length) err(w, 'case needs tabs');
            for (const t of c.tabs || []) { checkL(w, `tab ${t.id} label`, t.label, locales); checkL(w, `tab ${t.id} content`, t.content, locales); }
        }
    }

    for (const f of files.filter((x) => !x.startsWith('cases-'))) {
        const rel = `content/banks/${exam.id}/${f}`;
        if (onlyFile && path.resolve(onlyFile) !== path.join(ROOT, rel)) {
            // still count IDs/stems from other files for duplicate detection
        }
        let arr;
        try { arr = readJson(path.join(dir, f)); } catch (e) { err(rel, `invalid JSON: ${e.message}`); continue; }
        if (!Array.isArray(arr)) { err(rel, 'file must be a JSON array'); continue; }
        if (arr.length > 30) warn(rel, `${arr.length} items in one file (max 30 recommended)`);
        for (const it of arr) {
            const w = `${rel}#${it.id ?? '?'}`;
            s.items++;
            s.byCategory[it.category] = (s.byCategory[it.category] || 0) + 1;
            s.byType[it.type] = (s.byType[it.type] || 0) + 1;
            const st = it.review?.status;
            if (STATUSES.includes(st)) s[st]++;
            checkItem(w, it, exam, cats, locales, ids, stems, caseIds, caseUse);
        }
    }
    for (const [cid, steps] of caseUse) if (steps.length !== 6) warn(`${exam.id} ${cid}`, `case study has ${steps.length} items (expected 6, one per NCJMM step)`);
}

function isL(v) { return v && typeof v === 'object' && !Array.isArray(v) && typeof v.en === 'string'; }
function checkL(w, field, v, locales, { min = 1 } = {}) {
    if (!isL(v)) { err(w, `${field} must be a localized object with "en"`); return; }
    for (const l of locales) {
        if (typeof v[l] !== 'string' || v[l].trim().length < min) err(w, `${field} missing "${l}" text`);
    }
    for (const l of Object.keys(v)) if (!['en', 'fr'].includes(l)) err(w, `${field} has unknown locale "${l}"`);
    for (const re of BANNED_WORDS) for (const t of Object.values(v)) if (re.test(t)) err(w, `${field} contains banned wording ${re}`);
}
function checkOptions(w, opts, locales, { min, max, rationale = true, label = 'option' }) {
    if (!Array.isArray(opts)) { err(w, `${label}s must be an array`); return new Set(); }
    if (opts.length < min || opts.length > max) err(w, `${opts.length} ${label}s (expected ${min}–${max})`);
    const seen = new Set(); const texts = new Set();
    for (const o of opts) {
        if (!o.id) { err(w, `${label} without id`); continue; }
        if (seen.has(o.id)) err(w, `duplicate ${label} id ${o.id}`);
        seen.add(o.id);
        checkL(w, `${label} ${o.id} text`, o.text, locales);
        if (rationale) checkL(w, `${label} ${o.id} rationale`, o.rationale, locales, { min: 15 });
        const t = o.text?.en?.trim().toLowerCase();
        if (t && texts.has(t)) err(w, `duplicate ${label} text "${o.text.en}"`);
        if (t) texts.add(t);
    }
    return seen;
}

function checkItem(w, it, exam, cats, locales, ids, stems, caseIds, caseUse) {
    for (const k of ['id', 'exam', 'type', 'category', 'difficulty', 'stem', 'rationale', 'references', 'review', 'author', 'version']) if (it[k] == null) err(w, `missing ${k}`);
    if (it.id && !new RegExp(`^${exam.id}-[a-z0-9-]+$`).test(it.id)) err(w, `id must start with "${exam.id}-" and use a-z0-9-`);
    if (ids.has(it.id)) err(w, 'duplicate id'); ids.add(it.id);
    if (it.exam !== exam.id) err(w, `exam "${it.exam}" does not match folder ${exam.id}`);
    if (!TYPES.includes(it.type)) err(w, `unknown type ${it.type}`);
    else if (!exam.itemTypes.includes(it.type)) err(w, `type ${it.type} not allowed for ${exam.id}`);
    if (!cats.has(it.category)) err(w, `category "${it.category}" not in blueprint`);
    if (![1, 2, 3].includes(it.difficulty)) err(w, 'difficulty must be 1, 2 or 3');
    if (!Number.isInteger(it.version) || it.version < 1) err(w, 'version must be a positive integer');
    checkL(w, 'stem', it.stem, locales, { min: 10 });
    checkL(w, 'rationale', it.rationale, locales, { min: 30 });
    const stemKey = it.stem?.en?.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (stemKey && !it.caseId) { if (stems.has(stemKey)) err(w, `same stem as ${stems.get(stemKey)}`); else stems.set(stemKey, it.id); }

    // references
    if (!Array.isArray(it.references) || !it.references.length) err(w, 'needs at least one reference');
    for (const r of it.references || []) {
        if (!r.title || !r.url) { err(w, 'reference needs title and url'); continue; }
        let host;
        try { const u = new URL(r.url); if (u.protocol !== 'https:') err(w, `reference not https: ${r.url}`); host = u.hostname; } catch { err(w, `bad reference url ${r.url}`); continue; }
        if (BLOCKED_HOSTS.some((b) => host.includes(b))) err(w, `reference host not allowed (question bank / exam owner): ${host}`);
        if (r.accessed && !/^\d{4}-\d{2}-\d{2}$/.test(r.accessed)) err(w, `reference accessed date not YYYY-MM-DD: ${r.accessed}`);
    }

    // review
    const rv = it.review || {};
    if (!STATUSES.includes(rv.status)) err(w, `review.status must be one of ${STATUSES.join(', ')}`);
    if (rv.status === 'approved') {
        if (!rv.reviewerId) err(w, 'approved without reviewerId');
        else if (!reviewerIds.has(rv.reviewerId)) err(w, `reviewerId ${rv.reviewerId} not in content/packs/reviewers.json`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rv.reviewedAt || '')) err(w, 'approved without reviewedAt (YYYY-MM-DD)');
    }

    if (it.exhibit) {
        checkL(w, 'exhibit title', it.exhibit.title, locales);
        if (it.exhibit.text) checkL(w, 'exhibit text', it.exhibit.text, locales);
        else if (Array.isArray(it.exhibit.table)) it.exhibit.table.forEach((row, i) => Array.isArray(row) ? row.forEach((c, j) => checkL(w, `exhibit cell ${i},${j}`, c, locales)) : err(w, 'exhibit table rows must be arrays'));
        else err(w, 'exhibit needs text or table');
    }
    if (it.caseId) {
        if (!caseIds.has(it.caseId)) err(w, `caseId ${it.caseId} not found in cases-*.json`);
        if (!NCJMM.includes(it.ncjmm)) err(w, 'case item needs an ncjmm step');
        if (!caseUse.has(it.caseId)) caseUse.set(it.caseId, []);
        caseUse.get(it.caseId).push(it.ncjmm);
    } else if (it.ncjmm && !NCJMM.includes(it.ncjmm)) err(w, `unknown ncjmm step ${it.ncjmm}`);

    switch (it.type) {
        case 'mcq': {
            const ids2 = checkOptions(w, it.options, locales, { min: 3, max: 5 });
            if (typeof it.answer !== 'string' || !ids2.has(it.answer)) err(w, 'mcq answer must be one option id');
            break;
        }
        case 'sata': {
            const ids2 = checkOptions(w, it.options, locales, { min: 5, max: 8 });
            if (!Array.isArray(it.answer) || it.answer.length < 2 || it.answer.some((a) => !ids2.has(a))) err(w, 'sata answer must list 2+ option ids');
            else if (it.answer.length >= ids2.size) err(w, 'sata answer cannot be every option');
            else if (new Set(it.answer).size !== it.answer.length) err(w, 'sata answer has duplicates');
            break;
        }
        case 'ordered': {
            const ids2 = checkOptions(w, it.options, locales, { min: 4, max: 6 });
            if (!Array.isArray(it.answer) || it.answer.length !== ids2.size || new Set(it.answer).size !== ids2.size || it.answer.some((a) => !ids2.has(a))) err(w, 'ordered answer must list every option id once');
            break;
        }
        case 'matrix': {
            const rows = checkOptions(w, it.rows, locales, { min: 3, max: 8, label: 'row' });
            const cols = checkOptions(w, it.columns, locales, { min: 2, max: 5, rationale: false, label: 'column' });
            if (!it.answer || typeof it.answer !== 'object') { err(w, 'matrix answer must be an object'); break; }
            for (const r of rows) {
                const a = it.answer[r];
                if (it.multi) { if (!Array.isArray(a) || !a.length || a.some((c) => !cols.has(c))) err(w, `matrix row ${r} needs an array of column ids`); }
                else if (!cols.has(a)) err(w, `matrix row ${r} needs one column id`);
            }
            break;
        }
        case 'cloze': {
            checkL(w, 'template', it.template, locales);
            if (!Array.isArray(it.blanks) || !it.blanks.length) { err(w, 'cloze needs blanks'); break; }
            for (const b of it.blanks) {
                for (const l of locales) if (!it.template?.[l]?.includes(`[[${b.id}]]`)) err(w, `template (${l}) missing [[${b.id}]]`);
                const o = checkOptions(w, b.options, locales, { min: 3, max: 6, rationale: false, label: `blank ${b.id} option` });
                if (!o.has(b.answer)) err(w, `blank ${b.id} answer not an option`);
                checkL(w, `blank ${b.id} rationale`, b.rationale, locales, { min: 15 });
            }
            break;
        }
        case 'highlight': {
            if (!Array.isArray(it.segments) || it.segments.length < 4) { err(w, 'highlight needs 4+ segments'); break; }
            const sel = new Set();
            for (const sg of it.segments) {
                checkL(w, `segment ${sg.id}`, sg.text, locales);
                if (sg.selectable) { sel.add(sg.id); checkL(w, `segment ${sg.id} rationale`, sg.rationale, locales, { min: 15 }); }
            }
            if (sel.size < 4) err(w, 'highlight needs 4+ selectable segments');
            if (!Array.isArray(it.answer) || !it.answer.length || it.answer.some((a) => !sel.has(a))) err(w, 'highlight answer must list selectable segment ids');
            break;
        }
        case 'bowtie': {
            const b = it.bowtie || {};
            const c = checkOptions(w, b.conditions, locales, { min: 3, max: 5, label: 'condition' });
            const a = checkOptions(w, b.actions, locales, { min: 4, max: 6, label: 'action' });
            const p = checkOptions(w, b.parameters, locales, { min: 4, max: 6, label: 'parameter' });
            const ans = it.answer || {};
            if (!c.has(ans.condition)) err(w, 'bowtie answer.condition invalid');
            if (!Array.isArray(ans.actions) || ans.actions.length !== 2 || ans.actions.some((x) => !a.has(x))) err(w, 'bowtie answer.actions must be 2 action ids');
            if (!Array.isArray(ans.parameters) || ans.parameters.length !== 2 || ans.parameters.some((x) => !p.has(x))) err(w, 'bowtie answer.parameters must be 2 parameter ids');
            break;
        }
        case 'calc': {
            const a = it.answer || {};
            if (typeof a.value !== 'number' || !Number.isFinite(a.value)) err(w, 'calc answer.value must be a number');
            if (typeof a.tolerance !== 'number' || a.tolerance < 0) err(w, 'calc answer.tolerance must be >= 0');
            if (!a.unit) err(w, 'calc answer.unit required');
            break;
        }
    }
}

if (asJson) {
    console.log(JSON.stringify({ errors, warnings, summary }, null, 2));
} else {
    log.slice(0, 200).forEach((l) => console.log(l));
    if (log.length > 200) console.log(`… ${log.length - 200} more`);
    for (const [id, s] of Object.entries(summary)) {
        console.log(`${id}: ${s.items}/${s.target} items · ${s.approved} approved (launch needs ${s.minApproved}) · ${s.draft} draft · ${s.changes} changes · ${s.rejected} rejected`);
    }
    console.log(`packs:qa: ${errors} error(s), ${warnings} warning(s)`);
}
process.exit(errors ? 1 : 0);
