/**
 * Pages retired after the Google August 2026 spam update (18–21 Aug 2026).
 *
 * The site lost ~98% of Google impressions in that week while Bing was unaffected, which points at an
 * algorithmic spam demotion, not a technical fault. The patterns Google would have scored: 438 URLs made of
 * 146 pages × 3 languages where Portuguese mostly fell back to English, 78 thin templated "guides" with several
 * doorway variants per intent (merge-pdf / merge-pdf-online / combine-pdf / merge-large-pdfs), vertical-fluff
 * hubs, and off-topic Quran PDF download pages carrying two thirds of the clicks.
 *
 * - RETIRED_GUIDES → 410 Gone (no replacement page).
 * - GUIDE_REDIRECTS → 308 to the one page that owns the intent.
 * - RETIRED_PATHS → whole pages returned as 410 in every language. Since 2 Dec 2026 this includes the Quran
 *   download pages (surah-yasin-pdf, surah-baqarah-pdf), which were noindex until then.
 * - RETIRED_FILES → static files (no language prefix) returned as 410.
 * - RETIRED_LOCALES → whole language trees returned as 410.
 */

export const RETIRED_LOCALES = ['pt'] as const;

export const RETIRED_GUIDES = new Set<string>([
    // "pillar" hubs and vertical fluff with no tool behind them
    'ultimate-pdf-guide',
    'private-pdf-tools',
    'legal-pdf-tools',
    'pdf-accessibility-2026',
    'healthcare-pdf-security',
    'finance-pdf-security',
    'financial-statement-pdf',
    'google-classroom-student-guide',
    // guides for converters that do not exist as tools and never earned a click
    'email-to-pdf',
    'avif-to-pdf',
    // listed in guideMetadata but never had a page (its tool was cut); kept out of the guides index
    'phishing-pdf-guide',
    'ipynb-to-pdf',
]);

/** Doorway variants → the canonical guide for that intent. */
export const GUIDE_REDIRECTS: Record<string, string> = {
    'combine-pdf': 'merge-pdf',
    'merge-pdf-online': 'merge-pdf',
    'merge-large-pdfs': 'merge-pdf',
    'reduce-pdf-size': 'compress-pdf',
    'compress-pdf-online': 'compress-pdf',
    'compress-pdf-no-quality-loss': 'compress-pdf',
    'split-pdf-online': 'split-pdf',
    'pdf-to-word-online': 'pdf-to-word',
    'pdf-to-word-offline': 'pdf-to-word',
    'pdf-to-word-formatting': 'pdf-to-word',
    'pdf-to-word-scanned': 'pdf-to-word',
    'pdf-page-remover': 'delete-pdf-pages',
    'jpeg-to-pdf': 'jpg-to-pdf',
    'pdf-to-jpeg': 'pdf-to-jpg',
    'pdf-whiteout': 'remove-pdf-text',
    'aspx-to-pdf': 'php-to-pdf',
};

/** Tools with no measurable demand in Canada and no traffic in six months → 410. Their guides go with them. */
export const RETIRED_TOOLS = new Set<string>([
    'xrechnung-viewer', 'pdf-to-ubl', 'analyze-pdf', 'pdf-to-xml', 'xml-to-pdf', 'odt-to-pdf', 'gif-to-pdf', 'rtf-to-pdf',
    'tif-to-pdf', 'pdf-to-svg', 'cbr-to-pdf', 'odg-to-pdf', 'invoice-ocr', 'pdf-reader',
    // Second cut (Nov 2026): off-core converters a focused PDF-tools site does not need. The code-to-PDF pair
    // earned ~70 clicks in six months; the rest earned none.
    // ofx-to-excel was cut here too and restored on 25 Nov 2026: /fr/ofx-to-excel was the best non-brand page in
    // Search Console (4 clicks, 39 impressions, 10% CTR, position 9.6, Aug 24–Nov 23) and Canadian bank exports
    // (Desjardins, Tangerine) are its job. It now has a full article in both languages.
    'barcode-generator', 'pages-to-pdf', 'html-to-pdf', 'pdf-to-kindle', 'pdf-to-csv',
    // php-to-pdf came back on 25 Nov 2026 as one page for "my download saved as .php/.aspx": in 16 months of
    // Search Console it was the best non-Quran page after ACSM (/en/guides/php-to-pdf 173 clicks, 5,249 impressions,
    // position 13; the aspx pair ~33 clicks). aspx-to-pdf redirects to it (TOOL_REDIRECTS, GUIDE_REDIRECTS).
    // Verified broken while writing the guides (Nov 2026): unlock-pdf ignores the password and writes files that
    // stay encrypted; ppt-to-pdf dumps text runs and stretches images instead of rendering slides. A page that
    // fails on every real file is worse than no page. Bring them back when the tools work.
    'unlock-pdf', 'ppt-to-pdf',
]);

/** Duplicate tool pages → the one that owns the intent. */
export const TOOL_REDIRECTS: Record<string, string> = {
    'pdf-to-jpeg': 'pdf-to-jpg',
    'jpeg-to-pdf': 'jpg-to-pdf',
    'pdf-page-remover': 'delete-pdf-pages',
    // One image→PDF page and one PDF→image page, like the competitors that rank: jpg-to-pdf accepts every
    // image format; pdf-to-jpg explains when to pick PNG and links to pdf-to-png.
    'image-to-pdf': 'jpg-to-pdf',
    'png-to-pdf': 'jpg-to-pdf',
    'pdf-to-image': 'pdf-to-jpg',
    // Nov 2026 (playbook wave 3): the flatten intent has a real tool again.
    'make-pdf-non-editable': 'flatten-pdf',
    // One page for the "download saved as .php / .aspx" job.
    'aspx-to-pdf': 'php-to-pdf',
};

export const isToolLive = (slug: string) => !RETIRED_TOOLS.has(slug) && !(slug in TOOL_REDIRECTS);

/**
 * Guides folded into their tool page (the article now lives under the tool, one URL per intent).
 * Value = path after the language prefix. Standalone guides without a tool (acsm-to-pdf,
 * edit-xfa-pdf, change-pdf-viewer-mac) stay as guides.
 */
export const GUIDE_TO_TOOL: Record<string, string> = {
    'compress-pdf': '/compress-pdf',
    'crop-pdf': '/crop-pdf',
    'delete-pdf-pages': '/delete-pdf-pages',
    'epub-to-pdf': '/epub-to-pdf',
    'excel-to-pdf': '/excel-to-pdf',
    'extract-pdf-pages': '/extract-pdf-pages',
    'heic-to-pdf': '/heic-to-pdf',
    'image-to-pdf': '/jpg-to-pdf',
    'jpg-to-pdf': '/jpg-to-pdf',
    'make-pdf-fillable': '/make-pdf-fillable',
    'merge-pdf': '/merge-pdf',
    'ocr-pdf': '/ocr-pdf',
    'organize-pdf': '/organize-pdf',
    'pdf-to-epub': '/pdf-to-epub',
    'pdf-to-excel': '/pdf-to-excel',
    'pdf-to-image': '/pdf-to-jpg',
    'pdf-to-jpg': '/pdf-to-jpg',
    'pdf-to-png': '/pdf-to-png',
    'pdf-to-ppt': '/pdf-to-ppt',
    'pdf-to-word': '/pdf-to-word',
    'png-to-pdf': '/jpg-to-pdf',
    'ppt-to-pdf': '/ppt-to-pdf',
    'remove-pdf-text': '/tools/remove-pdf-text',
    'rotate-pdf': '/rotate-pdf',
    'sign-pdf': '/sign-pdf',
    'split-pdf': '/split-pdf',
    'word-to-pdf': '/word-to-pdf',
    // Retired as thin guides in Aug 2026; each intent now has a working tool page (Nov 2026).
    'flatten-pdf': '/flatten-pdf',
    'insert-picture-in-pdf': '/add-image-to-pdf',
    'trim-pdf': '/crop-pdf',
    'make-pdf-non-editable': '/flatten-pdf',
    'php-to-pdf': '/php-to-pdf',
};

/** Hub pages under /guides/ that only linked to other guides → the guides index. */
export const HUB_GUIDES = new Set<string>(['pdf-conversions', 'pdf-editing', 'pdf-security', 'pdf-ocr-analysis']);

/** Whole pages a focused tool site does not need: a pricing page for a free product, a changelog, a US tax form,
 *  thin "hub" category pages and comparison filler. 410 in every language. */
export const RETIRED_PATHS = new Set<string>([
    'pricing', 'changelog', 'compatibility', 'local-vs-cloud', 'howto', 'forms/irs-w4', 'forms',
    'tools/pdf-converter-tools', 'tools/pdf-editing-tools', 'tools/secure-pdf-tools', 'tools/business-pdf-tools',
    // 2 Dec 2026: religious-text download pages are not PDF tools. They were noindex; now gone for good.
    'surah-baqarah-pdf', 'surah-yasin-pdf',
]);

/** Static files that are not part of a PDF-tools site → 410. The Quran PDFs behind the retired surah pages, the US
 *  W-4 form behind the retired /forms/irs-w4 page, and the hand-written RSS/JSON feeds, which listed 30+ retired
 *  guides and had no generator to keep them current. */
export const RETIRED_FILES = new Set<string>([
    '/pdfs/surah-baqarah.pdf', '/pdfs/surah-yasin.pdf', '/forms/irs-w4-2025.pdf', '/feed.xml', '/feed.json',
]);

export const isGuideLive = (slug: string) => !RETIRED_GUIDES.has(slug) && !(slug in GUIDE_REDIRECTS) && !(slug in GUIDE_TO_TOOL) && !HUB_GUIDES.has(slug) && !RETIRED_TOOLS.has(slug) && !(slug in TOOL_REDIRECTS);
