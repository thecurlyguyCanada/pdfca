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
 *
 * After every successful production deploy (.github/workflows/indexnow.yml) it runs with SINCE = the previous
 * successful production deploy, so only pages whose sitemap lastmod moved since then are pushed. Sitemap lastmod
 * only changes when a page's facts change. Compared by calendar day, so a same-day page edit is never missed.
 */
const SITE = process.env.SITE || 'https://www.pdfcanada.ca';
const args = process.argv.slice(2);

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

const given = args.map((p) => (p.startsWith('http') ? p : `${SITE}${p}`));
const urls = FULL ? [...new Set([...(await sitemapUrls()), ...given])] : given.length ? given : await sitemapUrls();
console.log(`${urls.length} URLs`);
if (!urls.length) process.exit(0);
for (let i = 0; i < urls.length; i += 500) {
    const batch = urls.slice(i, i + 500);
    const res = await fetch(`${SITE}/api/indexnow`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urls: batch }) });
    console.log(`batch ${i / 500 + 1}: HTTP ${res.status} ${await res.text().then((t) => t.slice(0, 200))}`);
}
