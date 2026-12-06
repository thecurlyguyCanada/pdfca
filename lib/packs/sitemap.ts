/** Pack pages that belong in the sitemap, as [en, fr] path pairs. Utility screens (app, printables, success, restore,
 *  manage) are left out on purpose: they are noindex tools for buyers. */
import { EXAM_IDS } from './catalog';
import { examPath, landlordPath, letterPath, pagePath, LANDLORD_FORMS, LETTER_DOCS, type LandlordForm, type LetterDoc } from './routes';
import { PACKS_LIVE } from './live';

export function packSitemapPairs(): [string, string][] {
    const pairs: [string, string][] = [
        [pagePath('en', 'packs'), pagePath('fr', 'packs')],
        [pagePath('en', 'examHub'), pagePath('fr', 'examHub')],
    ];
    for (const e of EXAM_IDS) {
        pairs.push([examPath('en', e), examPath('fr', e)]);
        pairs.push([examPath('en', e, 'practice-questions'), examPath('fr', e, 'practice-questions')]);
        pairs.push([examPath('en', e, 'diagnostic'), examPath('fr', e, 'diagnostic')]);
    }
    if (PACKS_LIVE.landlord) {
        pairs.push([landlordPath('en'), landlordPath('fr')]);
        for (const f of Object.keys(LANDLORD_FORMS) as LandlordForm[]) pairs.push([landlordPath('en', f), landlordPath('fr', f)]);
    }
    if (PACKS_LIVE.letters) {
        pairs.push([letterPath('en'), letterPath('fr')]);
        for (const d of Object.keys(LETTER_DOCS) as LetterDoc[]) pairs.push([letterPath('en', d), letterPath('fr', d)]);
    }
    return pairs;
}
