# Google spam-update recovery log

## Background

Between 18 and 21 Aug 2026 Google cut pdfcanada.ca's impressions by about 98%. Bing was unaffected. That points to
an algorithmic spam demotion, not a technical fault (see the header of `lib/retired.ts`). Clean-up ran from Aug to
Dec 2026: the Portuguese tree, thin and doorway guides, off-core tools and, last, the Quran download pages were
retired (410) or folded into one page per intent (308).

## 2026-12-06: freeze lifted by the owner

- The owner ended the freeze early to launch Packs (`/en/packs`, `/en/exam-prep/...`, `/fr/forfaits`,
  `/fr/preparation-examens/...`). The 94-URL sitemap cap was removed from `scripts/check-build.mjs`; the live-link
  check stays.
- Pack content pages (hubs, exam landings, keyword landings, free diagnostics) are indexable and in the sitemap.
  Utility screens (study app, printables, checkout success, restore, manage) are `noindex` and not in the sitemap:
  they are tools for buyers, not pages we want ranked.
- Keep logging Search Console and Bing numbers in the table below so the effect of the new pages can be measured.

## 2026-12-02: clean-up finished, freeze starts

- Last off-topic pages to 410: `/{en,fr}/surah-yasin-pdf`, `/{en,fr}/surah-baqarah-pdf` (and unprefixed), the two
  Quran PDFs under `/pdfs/`, the US W-4 PDF under `/forms/`, and the hand-written `/feed.xml` and `/feed.json` (they
  listed 30+ retired guides).
- After this, no URL returns 200 with noindex. Every live page is in the sitemap and every other URL is a 308 or 410.
- Freeze until **2027-03-01**: no new pages, tools or languages, and no title or description changes. Only fixes for
  broken things are allowed (README, "Freeze until 2027-03-01"). The build fails if the sitemap grows past 94 URLs.

### Baseline (2026-12-02)

| Metric | Value | Source |
|---|---|---|
| Google impressions, last 28 days | 159 | Search Console (owner) |
| Google clicks, last 28 days | 13, all from "pdf canada" (avg. position 2.4) | Search Console (owner) |
| Google impressions, last 24 h | 5 | Search Console (owner) |
| Google non-brand clicks, last 28 days | 0 | Search Console (owner) |
| Bing impressions / clicks | **not available**: neither Bing Webmaster API key in the build environment has pdfcanada.ca on its account (`GetUserSites` lists other sites; `GetQueryStats` answers NotAuthorized) | Bing Webmaster API |
| URLs in sitemap.xml | 94 (47 pages × EN/FR) | `scripts/check-build.mjs` |
| Google indexed URLs | not recorded: fill in from Search Console, Pages report | Search Console (owner) |
| Bing indexed URLs | not recorded: fill in once the site is in Bing Webmaster Tools | Bing Webmaster Tools |

Manual step still open: add and verify `https://www.pdfcanada.ca/` in the Bing Webmaster account that owns the API
key, then export the last 3 months of queries and pages to `research/bing/<date>/`. `public/BingSiteAuth.xml` still
holds a placeholder code, so use DNS or meta-tag verification, or put the real code in that file.

## Check dates (nothing to build)

| Date | What to check |
|---|---|
| 2027-01-06 | Google: impressions and clicks, brand vs non-brand, indexed URLs. Bing: same, if available. Log here. |
| 2027-02-01 | Same as above. |
| After the next announced Google core or spam update | Same as above, once the rollout is finished. |
| 2027-03-01 | Freeze ends only if the recovery rule below is met. Otherwise extend it and log the reason. |

**Recovery rule:** Google non-brand impressions climbing for 2+ weeks in a row. Only then plan next steps, in small
batches: one change at a time, logged here with its date, so its effect can be read before the next one.

## Log

| Date | Google impr. (28d) | Google clicks (28d) | Bing impr. | Bing clicks | Indexed | Note |
|---|---|---|---|---|---|---|
| 2026-12-02 | 159 | 13 (brand) | n/a | n/a | n/a | Baseline; freeze starts. |
