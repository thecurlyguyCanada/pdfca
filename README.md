<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/13kgR3EA0xB2A-pLnBQNdgRKdx54rSy7o

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Freeze until 2027-03-01

After the Google August 2026 spam update the site was cut back to 94 sitemap URLs (47 pages × EN/FR) on
2026-12-02. Until **2027-03-01**:

- **No new pages, tools or languages.**
- **No title or description changes.**
- **Allowed:** fixing something broken: a bug, a 5xx, a wrong fact or a claim the code does not back up.
- **Allowed (Bing only):** answer-first fixes (exact query in the H1 and first sentence, a table, an FAQ with the
  exact queries) on at most 5 pages that sit at Bing positions 4–15 with 100+ impressions, backed by an export in
  `research/bing/`.

Enforced at build time by `scripts/check-build.mjs` (runs after `next build`):

- the build fails if `sitemap.xml` lists more than 94 URLs (`FREEZE.maxSitemapUrls`);
- the build fails if any built page, `llms.txt` or the sitemap links to a URL that is not a live page (a 410 from
  `lib/retired.ts`, a redirect or a missing page).

The baseline, the check dates and the rule for ending the freeze are in [docs/recovery.md](docs/recovery.md).
Retired URLs answer 410 Gone through `middleware.ts` + `lib/retired.ts`; never noindex a page we do not want back.
