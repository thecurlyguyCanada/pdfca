/**
 * A tiny document model shared by the PDF and Word renderers, so both files always say the same thing.
 * Built client-side from the user's answers; nothing here is sent anywhere.
 */
export type Block =
    | { t: 'title'; text: string }
    | { t: 'caption'; left: string[]; right?: string } // "CANADA / PROVINCE OF ONTARIO )  TO WIT:"
    | { t: 'h'; text: string }
    | { t: 'p'; text: string; bold?: boolean }
    | { t: 'num'; n: number; text: string }
    | { t: 'kv'; rows: [string, string][] }
    | { t: 'sig'; lines: string[] } // a signature line, then the labels under it
    | { t: 'jurat'; left: string[]; right: string[] } // left: "Declared before me…" + commissioner line; right: declarant line
    | { t: 'small'; text: string }
    | { t: 'space' }
    | { t: 'break' };

export const BLANK = '____________________';
export const SHORT = '________';

export type Prov = 'AB' | 'BC' | 'MB' | 'NB' | 'NL' | 'NS' | 'NT' | 'NU' | 'ON' | 'PE' | 'QC' | 'SK' | 'YT';
export const PROVS: Record<Prov, { en: string; fr: string; territory?: boolean }> = {
    AB: { en: 'Alberta', fr: 'Alberta' }, BC: { en: 'British Columbia', fr: 'Colombie-Britannique' }, MB: { en: 'Manitoba', fr: 'Manitoba' },
    NB: { en: 'New Brunswick', fr: 'Nouveau-Brunswick' }, NL: { en: 'Newfoundland and Labrador', fr: 'Terre-Neuve-et-Labrador' }, NS: { en: 'Nova Scotia', fr: 'Nouvelle-Écosse' },
    NT: { en: 'Northwest Territories', fr: 'Territoires du Nord-Ouest', territory: true }, NU: { en: 'Nunavut', fr: 'Nunavut', territory: true },
    ON: { en: 'Ontario', fr: 'Ontario' }, PE: { en: 'Prince Edward Island', fr: 'Île-du-Prince-Édouard' }, QC: { en: 'Quebec', fr: 'Québec' },
    SK: { en: 'Saskatchewan', fr: 'Saskatchewan' }, YT: { en: 'Yukon', fr: 'Yukon', territory: true },
};

/** "PROVINCE OF ONTARIO" / "PROVINCE DE L'ONTARIO" / "YUKON TERRITORY"-style caption line. */
export function provCaption(p: Prov, lang: 'en' | 'fr'): string {
    const v = PROVS[p];
    if (lang === 'en') return (v.territory ? v.en : `Province of ${v.en}`).toUpperCase();
    if (v.territory) return v.fr.toUpperCase();
    const elide = /^[AEIOUÎÉ]/i.test(v.fr) ? 'DE L’' : ['QC', 'MB', 'NB'].includes(p) ? 'DU ' : ['BC', 'NS', 'SK'].includes(p) ? 'DE LA ' : 'DE ';
    return `PROVINCE ${elide}${v.fr.toUpperCase()}`;
}

/** Long date in the document language, from an ISO date. */
export const longDate = (iso: string, lang: 'en' | 'fr') =>
    new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
