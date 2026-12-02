#!/usr/bin/env node
/**
 * Runs after `next build` (see the "build" script), so a failure fails the Vercel deploy.
 *
 * 1. Internal links: every /en/… or /fr/… URL in the built HTML (href, canonical, hreflang), in llms.txt and in
 *    sitemap.xml must be a page this build prerendered. A link to a 410 page (lib/retired.ts), a redirect, or a
 *    page that does not exist fails. Links to retired static files (RETIRED_FILES) fail too.
 * 2. Freeze (README "Freeze until 2027-03-01"): sitemap.xml may not list more URLs than FREEZE.maxSitemapUrls.
 *    Raise the cap only when the freeze ends, or when a page is restored as a bug fix (and log it in
 *    docs/recovery.md).
 *
 * Run by hand after a build: node scripts/check-build.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

export const FREEZE = { until: '2027-03-01', maxSitemapUrls: 94, baselineDate: '2026-12-02' };

const NEXT = path.resolve('.next');
const APP = path.join(NEXT, 'server', 'app');
const routes = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(NEXT, 'prerender-manifest.json'), 'utf8')).routes));
const retired = fs.readFileSync('lib/retired.ts', 'utf8');
const retiredFiles = new Set([...retired.slice(retired.indexOf('export const RETIRED_FILES'), retired.indexOf('export const isGuideLive')).matchAll(/'(\/[^']+)'/g)].map((m) => m[1]));

const retiredPaths = new Set([...retired.slice(retired.indexOf('export const RETIRED_PATHS'), retired.indexOf('export const RETIRED_FILES')).matchAll(/'([a-z0-9/-]+)'/g)].map((m) => m[1]));
// A page can be prerendered and still answer 410 from middleware; those count as retired, not live.
for (const r of [...routes]) if (retiredPaths.has(r.replace(/^\/\w\w\//, ''))) routes.delete(r);

let failures = 0;
const fail = (msg) => { failures++; if (failures <= 50) console.log(`✗ ${msg}`); };

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
const files = walk(APP).filter((f) => f.endsWith('.html') || f.endsWith('.body'));

const ORIGIN = /^https?:\/\/(www\.)?pdfcanada\.ca/;
let checked = 0;
for (const file of files) {
    const rel = path.relative(APP, file);
    if (/_not-found|_global-error/.test(rel)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const urls = new Set();
    for (const [, u] of text.matchAll(/(?:href|src)="([^"]+)"/g)) urls.add(u);
    for (const [, u] of text.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.add(u);
    for (const [, u] of text.matchAll(/hreflang="[^"]*"\s+href="([^"]+)"/gi)) urls.add(u);
    if (rel.startsWith('llms.txt')) for (const [, u] of text.matchAll(/\((https?:\/\/[^)\s]+|\/[^)\s]+)\)/g)) urls.add(u);
    for (const raw of urls) {
        const u = raw.replace(ORIGIN, '').replace(/[#?].*$/, '');
        if (!u.startsWith('/') || u.startsWith('//')) continue;
        if (retiredFiles.has(u)) { fail(`${rel} links to retired file ${raw}`); continue; }
        if (!/^\/(en|fr|pt)(\/|$)/.test(u)) continue;
        checked++;
        const p = u.length > 3 ? u.replace(/\/$/, '') : u;
        if (!routes.has(p)) fail(`${rel} links to ${raw}, which is not a live page (410, redirect or missing)`);
    }
}

const sitemap = fs.readFileSync(path.join(APP, 'sitemap.xml.body'), 'utf8');
const count = (sitemap.match(/<url>/g) || []).length;
if (/\/pt(\/|<)/.test(sitemap)) fail('sitemap.xml lists a /pt/ URL');
const today = new Date().toISOString().slice(0, 10);
if (today < FREEZE.until && count > FREEZE.maxSitemapUrls) {
    fail(`sitemap.xml has ${count} URLs; the freeze caps it at ${FREEZE.maxSitemapUrls} until ${FREEZE.until} (README "Freeze")`);
}

console.log(`check-build: ${files.length} files, ${checked} internal links, sitemap ${count}/${FREEZE.maxSitemapUrls} URLs, ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
