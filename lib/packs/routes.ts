/**
 * Localized URLs for Packs. English and French pages have their own slugs (/en/exam-prep ↔ /fr/preparation-examens),
 * so every link and hreflang pair goes through here.
 */
import type { ExamId } from './catalog';

export type Lang = 'en' | 'fr';

export const EXAM_SLUGS: Record<ExamId, Record<Lang, string>> = {
    'nacc-psw': { en: 'nacc-psw-exam', fr: 'examen-psw-nacc' },
    'rex-pn': { en: 'rex-pn', fr: 'rex-pn' },
    'nclex-rn': { en: 'nclex-rn', fr: 'nclex-rn' },
};

export type ExamSub = 'diagnostic' | 'app' | 'printable' | 'practice-questions';
export const EXAM_SUBS: Record<ExamSub, Record<Lang, string>> = {
    diagnostic: { en: 'diagnostic', fr: 'diagnostic' },
    app: { en: 'app', fr: 'application' },
    printable: { en: 'printable', fr: 'imprimable' },
    'practice-questions': { en: 'practice-questions', fr: 'questions-pratique' },
};

export type LandlordForm = 'n4' | 'n9' | 'n12' | 'lease';
export const LANDLORD_FORMS: Record<LandlordForm, Record<Lang, string>> = {
    n4: { en: 'n4', fr: 'n4' },
    n9: { en: 'n9', fr: 'n9' },
    n12: { en: 'n12', fr: 'n12' },
    lease: { en: 'lease', fr: 'bail' },
};

export type LetterDoc = 'statdec' | 'travel';
export const LETTER_DOCS: Record<LetterDoc, Record<Lang, string>> = {
    statdec: { en: 'statutory-declaration', fr: 'declaration-solennelle' },
    travel: { en: 'travel-consent-letter', fr: 'lettre-consentement-voyage' },
};

const P = {
    packs: { en: 'packs', fr: 'forfaits' },
    examHub: { en: 'exam-prep', fr: 'preparation-examens' },
    landlord: { en: 'packs/landlord', fr: 'forfaits/proprietaire' },
    letters: { en: 'packs/letters', fr: 'forfaits/lettres' },
    restore: { en: 'restore', fr: 'restaurer' },
    success: { en: 'packs/success', fr: 'forfaits/merci' },
    manage: { en: 'packs/manage', fr: 'forfaits/gerer' },
} as const;

export type PageKey = keyof typeof P;

/** Path without the language prefix, e.g. "exam-prep/rex-pn/diagnostic". */
export const pagePath = (lang: Lang, key: PageKey) => P[key][lang];
export const examPath = (lang: Lang, exam: ExamId, sub?: ExamSub) =>
    `${P.examHub[lang]}/${EXAM_SLUGS[exam][lang]}${sub ? `/${EXAM_SUBS[sub][lang]}` : ''}`;
export const landlordPath = (lang: Lang, form?: LandlordForm) => `${P.landlord[lang]}${form ? `/${LANDLORD_FORMS[form][lang]}` : ''}`;
export const letterPath = (lang: Lang, doc?: LetterDoc) => `${P.letters[lang]}${doc ? `/${LETTER_DOCS[doc][lang]}` : ''}`;

/** Absolute-path href: "/fr/preparation-examens/rex-pn". */
export const href = (lang: Lang, path: string) => `/${lang}/${path}`;

export const examFromSlug = (lang: Lang, slug: string): ExamId | undefined =>
    (Object.keys(EXAM_SLUGS) as ExamId[]).find((e) => EXAM_SLUGS[e][lang] === slug);
export const subFromSlug = (lang: Lang, slug: string): ExamSub | undefined =>
    (Object.keys(EXAM_SUBS) as ExamSub[]).find((s) => EXAM_SUBS[s][lang] === slug);
export const formFromSlug = (lang: Lang, slug: string): LandlordForm | undefined =>
    (Object.keys(LANDLORD_FORMS) as LandlordForm[]).find((f) => LANDLORD_FORMS[f][lang] === slug);
export const docFromSlug = (lang: Lang, slug: string): LetterDoc | undefined =>
    (Object.keys(LETTER_DOCS) as LetterDoc[]).find((d) => LETTER_DOCS[d][lang] === slug);

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.pdfcanada.ca').replace(/\/$/, '');
export const absolute = (lang: Lang, path: string) => `${SITE_URL}/${lang}/${path}`;

/** Both language versions of the same page, for hreflang and the language switcher. */
export const alternates = (en: string, fr: string) => ({ en: `/en/${en}`, fr: `/fr/${fr}` });

/** Every pack page as an [en, fr] pair (without the language prefix). */
function allPairs(): [string, string][] {
    const pairs: [string, string][] = (Object.keys(P) as PageKey[]).map((k) => [P[k].en, P[k].fr]);
    for (const e of Object.keys(EXAM_SLUGS) as ExamId[]) {
        pairs.push([examPath('en', e), examPath('fr', e)]);
        for (const s of Object.keys(EXAM_SUBS) as ExamSub[]) pairs.push([examPath('en', e, s), examPath('fr', e, s)]);
    }
    for (const f of Object.keys(LANDLORD_FORMS) as LandlordForm[]) pairs.push([landlordPath('en', f), landlordPath('fr', f)]);
    for (const d of Object.keys(LETTER_DOCS) as LetterDoc[]) pairs.push([letterPath('en', d), letterPath('fr', d)]);
    return pairs;
}

/**
 * Language switcher for pack pages, whose slugs differ by language: "/en/exam-prep/nacc-psw-exam" ->
 * "/fr/preparation-examens/examen-psw-nacc". Returns null for any other page (the switcher then swaps the prefix).
 */
export function switchPackPath(pathname: string, to: Lang): string | null {
    const m = pathname.match(/^\/(en|fr)\/(.+?)\/?$/);
    if (!m) return null;
    const from = m[1] as Lang;
    const rest = m[2];
    const hit = allPairs().find((p) => p[from === 'en' ? 0 : 1] === rest);
    return hit ? `/${to}/${hit[to === 'en' ? 0 : 1]}` : null;
}
