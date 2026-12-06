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

## Freeze (lifted 2026-12-06)

After the Google August 2026 spam update the site was cut back to 94 sitemap URLs on 2026-12-02 and frozen. The
owner lifted the freeze on 2026-12-06 to add Packs (paid exam prep and document builders, see
[docs/packs/](docs/packs/)). The rules that still apply:

- Keep every free tool free and unchanged.
- Fix broken things first: a bug, a 5xx, a wrong fact or a claim the code does not back up.
- `scripts/check-build.mjs` (runs after `next build`) fails the build if any built page, `llms.txt` or the sitemap
  links to a URL that is not a live page (a 410 from `lib/retired.ts`, a redirect or a missing page), or if the
  sitemap lists a `/pt/` URL. The 94-URL cap is gone.

The baseline and the recovery log are in [docs/recovery.md](docs/recovery.md).
Retired URLs answer 410 Gone through `middleware.ts` + `lib/retired.ts`; never noindex a page we do not want back.
