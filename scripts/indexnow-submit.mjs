#!/usr/bin/env node
/**
 * Push every URL in the live sitemap to IndexNow (Bing, Yandex, Naver, Seznam) through the site's
 * own /api/indexnow route, 500 URLs a request.
 *
 *   node scripts/indexnow-submit.mjs                       # all sitemap URLs
 *   node scripts/indexnow-submit.mjs /en/merge-pdf /fr/merge-pdf   # specific paths
 *   SITE=https://preview.example node scripts/indexnow-submit.mjs
 *   DAYS=7 node scripts/indexnow-submit.mjs               # only pages whose sitemap lastmod is in the last 7 days
 *   SINCE=2026-12-01T18:00:00Z node scripts/indexnow-submit.mjs   # only pages whose lastmod date is on/after that day
 *   FULL=1 node scripts/indexnow-submit.mjs /en/surah-yasin-pdf    # every sitemap URL plus the given paths
 *   node scripts/indexnow-submit.mjs --urls-file docs/indexnow-removed-2026-12-03.txt   # one-off list (paths or URLs)
 *   node scripts/indexnow-submit.mjs --removed-since <sha> # also URLs retired since <sha> (see below)
 *   DRY=1 node scripts/indexnow-submit.mjs ...             # print the URLs, post nothing
 *
 * Removed URLs (Dec 3, 2026, Bing Webmaster: "Notify IndexNow of dead links"): a page retired in lib/retired.ts
 * answers 308/410 and leaves the sitemap, so the lastmod filter never sees it and Bing keeps recrawling it.
 * --removed-since <sha> adds every slug/path added to lib/retired.ts since <sha> (as the URLs the middleware now
 * 308s or 410s, in each language) and every deleted app/[lang]/<page>/page.tsx. The workflow passes the previous
 * production deploy's sha. The one-time list of older removed URLs is docs/indexnow-removed-2026-12-03.txt.
 *
 * After every successful production deploy (.github/workflows/indexnow.yml) it runs with SINCE = the previous
 * successful production deploy, so only pages whose sitemap lastmod moved since then are pushed. Sitemap lastmod
 * only changes when a page's facts change. Compared by calendar day, so a same-day page edit is never missed.
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const SITE = process.env.SITE || 'https://www.pdfcanada.ca';
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(name); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const urlsFile = opt('--urls-file');
const removedSince = opt('--removed-since');
const args = argv;
const DRY = !!process.env.DRY;
const LANGS = ['en', 'fr'];

/** Quoted names per `export const` block of lib/retired.ts (Record keys only, comments stripped). */
function retiredLists(src) {
    const out = {};
    for (const block of src.replace(/\/\/.*$/gm, '').split(/^export const /m).slice(1)) {
        const name = block.match(/^(\w+)/)?.[1];
        const body = block.slice(block.indexOf('=') + 1);
        const re = /Record<|:\s*\{/.test(body.slice(0, 40)) ? /'([^']+)'\s*:/g : /'([^']+)'/g;
        out[name] = new Set([...body.matchAll(re)].map((m) => m[1]));
    }
    return out;
}

/** Paths retired since <sha>: new entries in lib/retired.ts and deleted page routes. */
function removedPaths(sha) {
    const git = (c) => execSync(c, { encoding: 'utf8', maxBuffer: 64 << 20 });
    let before = '';
    try { before = execSync(`git show ${sha}:lib/retired.ts`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* file did not exist then */ }
    const was = retiredLists(before);
    const now = retiredLists(readFileSync('lib/retired.ts', 'utf8'));
    const added = (name) => [...(now[name] || [])].filter((x) => !(was[name] || new Set()).has(x));
    const paths = new Set();
    for (const l of LANGS) {
        for (const s of [...added('RETIRED_GUIDES'), ...added('GUIDE_REDIRECTS'), ...added('GUIDE_TO_TOOL'), ...added('HUB_GUIDES')]) paths.add(`/${l}/guides/${s}`);
        for (const s of added('RETIRED_TOOLS')) { paths.add(`/${l}/${s}`); paths.add(`/${l}/guides/${s}`); }
        for (const s of added('TOOL_REDIRECTS')) paths.add(`/${l}/${s}`);
        for (const p of added('RETIRED_PATHS')) paths.add(`/${l}/${p}`);
    }
    for (const p of added('RETIRED_PATHS')) paths.add(`/${p}`);
    for (const f of added('RETIRED_FILES')) paths.add(f);
    for (const l of added('RETIRED_LOCALES')) paths.add(`/${l}`);
    for (const line of git(`git diff --name-status ${sha} HEAD -- app`).split('\n')) {
        const m = line.match(/^D\s+app\/\[lang\]\/(.+)\/page\.tsx$/);
        if (m && !m[1].includes('[') && !m[1].includes('(')) for (const l of LANGS) paths.add(`/${l}/${m[1]}`);
    }
    return [...paths];
}

const DAYS = process.env.DAYS ? Number(process.env.DAYS) : null;
const SINCE = process.env.SINCE ? process.env.SINCE.slice(0, 10) : null; // YYYY-MM-DD
const FULL = !!process.env.FULL;

async function sitemapUrls() {
    const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
    const cutoff = DAYS ? Date.now() - DAYS * 86400000 : 0;
    return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
        .map((m) => ({ loc: m[1].match(/<loc>([^<]+)<\/loc>/)?.[1], lastmod: m[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] }))
        .filter((u) => u.loc)
        .filter((u) => FULL || !SINCE || !u.lastmod || u.lastmod.slice(0, 10) >= SINCE)
        .filter((u) => FULL || !DAYS || !u.lastmod || Date.parse(u.lastmod) >= cutoff)
        .map((u) => u.loc);
}

const toUrl = (p) => (p.startsWith('http') ? p : `${SITE}${p}`);
if (urlsFile) {
    args.push(...readFileSync(urlsFile, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('/') || l.startsWith('http')));
}
const given = args.map(toUrl);
let urls = FULL ? [...new Set([...(await sitemapUrls()), ...given])] : given.length ? given : await sitemapUrls();
if (removedSince && !/^0+$/.test(removedSince)) {
    const gone = removedPaths(removedSince).map(toUrl).filter((u) => !urls.includes(u));
    console.log(`${gone.length} URL(s) removed since ${removedSince.slice(0, 7)}`);
    urls = [...urls, ...gone];
}
console.log(`${urls.length} URLs`);
if (!urls.length) process.exit(0);
if (DRY) {
    urls.forEach((u) => console.log(`  ${u}`));
    process.exit(0);
}
for (let i = 0; i < urls.length; i += 500) {
    const batch = urls.slice(i, i + 500);
    const res = await fetch(`${SITE}/api/indexnow`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urls: batch }) });
    console.log(`batch ${i / 500 + 1}: HTTP ${res.status} ${await res.text().then((t) => t.slice(0, 200))}`);
}
