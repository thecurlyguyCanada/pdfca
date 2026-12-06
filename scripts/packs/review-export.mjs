#!/usr/bin/env node
/**
 * Export a question bank for the licensed reviewer (RN/RPN):
 *   review/<exam>.html  every item, readable and printable: stem, exhibit, options with the key marked, every
 *                       rationale, references (linked), the author's CHECK notes, in English and French side by side.
 *   review/<exam>.csv   one row per item for the decision: approve, reject or changes, plus a note.
 *
 *   npm run packs:review-export -- --exam rex-pn                       # items still in draft or "changes"
 *   npm run packs:review-export -- --exam rex-pn --status all          # every item
 *   npm run packs:review-export -- --exam rex-pn --category pharmacology
 *
 * Then: npm run packs:review-import (see docs/packs/AUTHORING.md). The CSV carries each item's version; the import
 * refuses a decision on an item that changed after it was exported.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d; };
const exam = arg('exam');
const statusArg = arg('status', 'draft,changes');
const category = arg('category');
const EXAMS = ['nacc-psw', 'rex-pn', 'nclex-rn'];
if (!EXAMS.includes(exam)) { console.error(`--exam must be one of ${EXAMS.join(', ')}`); process.exit(1); }

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const dir = path.join(ROOT, 'content/banks', exam);
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
const items = [], cases = new Map();
for (const f of files) {
    for (const x of readJson(path.join(dir, f))) {
        if (/^cases-/.test(f)) cases.set(x.id, x); else items.push({ ...x, _file: f });
    }
}
const blueprint = readJson(path.join(ROOT, 'content/blueprints', `${exam}.json`));
const examCfg = readJson(path.join(ROOT, 'content/exams', `${exam}.json`));
const catName = Object.fromEntries(blueprint.categories.map((c) => [c.id, c.name.en]));
const statuses = statusArg === 'all' ? null : statusArg.split(',');
const picked = items.filter((i) => (!statuses || statuses.includes(i.review.status)) && (!category || i.category === category));
if (!picked.length) { console.error('No items match.'); process.exit(1); }

// ---------- HTML ----------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hasFr = picked.some((i) => i.stem.fr);
const L = (v, cls = '') => {
    if (v == null) return '';
    if (typeof v === 'string') return `<div class="${cls}">${esc(v)}</div>`;
    return hasFr
        ? `<div class="bi ${cls}"><div lang="en">${esc(v.en)}</div><div lang="fr" class="${v.fr ? '' : 'missing'}">${esc(v.fr || '(no French)')}</div></div>`
        : `<div class="${cls}" lang="en">${esc(v.en)}</div>`;
};
const optList = (opts, correct, order) => `<ol class="opts">${opts.map((o) => {
    const ok = order ? null : correct.includes(o.id);
    const pos = order ? order.indexOf(o.id) + 1 : null;
    return `<li class="${ok ? 'ok' : ''}"><span class="key">${esc(o.id)}${ok ? ' ✓' : ''}${pos ? ` → ${pos}` : ''}</span>${L(o.text)}${o.rationale ? L(o.rationale, 'why') : ''}</li>`;
}).join('')}</ol>`;

function body(it) {
    switch (it.type) {
        case 'mcq': return optList(it.options, [it.answer]);
        case 'sata': return optList(it.options, it.answer);
        case 'ordered': return `<p class="hint">Correct order shown after each arrow.</p>${optList(it.options, [], it.answer)}`;
        case 'matrix': {
            const head = `<tr><th></th>${it.columns.map((c) => `<th>${L(c.text)}</th>`).join('')}</tr>`;
            const rows = it.rows.map((r) => {
                const a = it.answer[r.id]; const want = Array.isArray(a) ? a : [a];
                return `<tr><th>${L(r.text)}${L(r.rationale, 'why')}</th>${it.columns.map((c) => `<td class="${want.includes(c.id) ? 'ok' : ''}">${want.includes(c.id) ? '✓' : ''}</td>`).join('')}</tr>`;
            }).join('');
            return `<table class="matrix">${head}${rows}</table><p class="hint">${it.multi ? 'Several answers per row allowed.' : 'One answer per row.'}</p>`;
        }
        case 'cloze': return `${L(it.template, 'tpl')}${it.blanks.map((b) => `<div class="blank"><strong>[[${esc(b.id)}]]</strong>${optList(b.options, [b.answer])}${L(b.rationale, 'why')}</div>`).join('')}`;
        case 'highlight': return `<ol class="opts">${it.segments.map((s) => `<li class="${it.answer.includes(s.id) ? 'ok' : ''} ${s.selectable ? '' : 'plain'}"><span class="key">${esc(s.id)}${it.answer.includes(s.id) ? ' ✓' : ''}${s.selectable ? '' : ' (not selectable)'}</span>${L(s.text)}${s.rationale ? L(s.rationale, 'why') : ''}</li>`).join('')}</ol>`;
        case 'bowtie': {
            const a = it.answer;
            return `<h4>Condition (1)</h4>${optList(it.bowtie.conditions, [a.condition])}<h4>Actions (2)</h4>${optList(it.bowtie.actions, a.actions)}<h4>Parameters to monitor (2)</h4>${optList(it.bowtie.parameters, a.parameters)}`;
        }
        case 'calc': return `<p class="calc">Answer: <strong>${esc(it.answer.value)} ${esc(it.answer.unit)}</strong> (accepted ± ${esc(it.answer.tolerance)})</p>`;
        default: return `<pre>${esc(JSON.stringify(it, null, 2))}</pre>`;
    }
}

const shownCases = new Set();
const sections = picked.map((it, n) => {
    let caseHtml = '';
    if (it.caseId && !shownCases.has(it.caseId) && cases.has(it.caseId)) {
        shownCases.add(it.caseId);
        const c = cases.get(it.caseId);
        caseHtml = `<section class="case"><h2>Case ${esc(c.id)}</h2>${L(c.title, 'ctitle')}${c.tabs.map((t) => `<h4>${esc(t.label.en)}</h4>${L(t.content, 'pre')}`).join('')}</section>`;
    }
    const ex = it.exhibit ? `<div class="exhibit">${L(it.exhibit.title, 'etitle')}${it.exhibit.text ? L(it.exhibit.text, 'pre') : ''}${it.exhibit.table ? `<table>${it.exhibit.table.map((row, i) => `<tr>${row.map((c) => (i ? `<td>${L(c)}</td>` : `<th>${L(c)}</th>`)).join('')}</tr>`).join('')}</table>` : ''}</div>` : '';
    const refs = `<ul class="refs">${(it.references || []).map((r) => `<li><a href="${esc(r.url)}">${esc(r.title)}</a>, ${esc(r.publisher)}${r.section ? `, ${esc(r.section)}` : ''} (accessed ${esc(r.accessed)})</li>`).join('')}</ul>`;
    const note = it.review.notes ? `<p class="note"><strong>Author note:</strong> ${esc(it.review.notes)}</p>` : '';
    return `${caseHtml}<article id="${esc(it.id)}">
<header><span class="num">${n + 1}</span><code>${esc(it.id)}</code><span>${esc(catName[it.category] || it.category)}</span><span>${esc(it.type)}</span><span>difficulty ${esc(it.difficulty)}</span><span>v${esc(it.version)}</span><span class="st st-${esc(it.review.status)}">${esc(it.review.status)}</span>${it.ncjmm ? `<span>${esc(it.ncjmm)}</span>` : ''}</header>
${note}${ex}${L(it.stem, 'stem')}${body(it)}<h4>Rationale</h4>${L(it.rationale, 'why')}<h4>References</h4>${refs}
<p class="decide">Decision: ☐ approve ☐ changes ☐ reject &nbsp; Note: ____________________________</p></article>`;
}).join('\n');

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(examCfg.name?.en || exam)} review: ${picked.length} items</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;color:#111;max-width:1100px;margin:2rem auto;padding:0 1rem}
h1{margin:0}.meta{color:#555}article,section.case{border-top:2px solid #111;padding:1rem 0;break-inside:avoid-page}
section.case{background:#f4f7f6;padding:1rem;border:1px solid #9ab}
header{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;font-size:13px;color:#444}header code{font-weight:700;color:#111}
.num{background:#111;color:#fff;border-radius:3px;padding:0 6px}.st{padding:0 6px;border-radius:3px;background:#eee}.st-approved{background:#cfe9d6}.st-changes{background:#fde7c4}.st-rejected{background:#f6c9c9}
.bi{display:grid;grid-template-columns:1fr 1fr;gap:1rem}.bi>div[lang=fr]{border-left:1px solid #ddd;padding-left:1rem}.missing{color:#a33;font-style:italic}
.stem{font-weight:600;margin:.6rem 0}.why{color:#3d4b47;font-size:13.5px;font-weight:400;margin-top:2px}.pre{white-space:pre-wrap}
.opts{list-style:none;padding:0;margin:.4rem 0}.opts li{border:1px solid #ddd;border-radius:4px;padding:.4rem .6rem;margin:.3rem 0}.opts li.ok{border-color:#2a7d4f;background:#eef8f1}.opts li.plain{border-style:dashed;color:#555}
.key{font-weight:700;display:inline-block;min-width:2.2rem}.note{background:#fff4d6;border:1px solid #e0b84c;padding:.4rem .6rem}
.exhibit{background:#f6f6f6;border:1px solid #ccc;padding:.6rem;margin:.6rem 0}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:4px 6px;text-align:left;vertical-align:top}
td.ok{background:#eef8f1;text-align:center;font-weight:700}.hint{color:#666;font-size:13px}.refs{font-size:13.5px}.decide{color:#555;font-size:13px}
@media print{body{margin:0;max-width:none}a{color:inherit}}
</style></head><body>
<h1>${esc(examCfg.name?.en || exam)}: reviewer export</h1>
<p class="meta">${picked.length} items (${statuses ? `status ${statuses.join(', ')}` : 'all statuses'}${category ? `, category ${esc(category)}` : ''}). Exported ${new Date().toISOString().slice(0, 10)}. Correct answers are marked ✓. Record decisions in review/${exam}.csv.</p>
${sections}
</body></html>`;

// ---------- CSV ----------
const csvCell = (s) => { const v = String(s ?? ''); return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
const header = ['id', 'version', 'category', 'type', 'status', 'author_note', 'stem_en', 'decision', 'note'];
const rows = picked.map((i) => [i.id, i.version, i.category, i.type, i.review.status, i.review.notes || '', i.stem.en.slice(0, 160), '', '']);
const csv = '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

const out = path.join(ROOT, 'review');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, `${exam}.html`), html);
fs.writeFileSync(path.join(out, `${exam}.csv`), csv);
console.log(`review/${exam}.html and review/${exam}.csv: ${picked.length} items`);
