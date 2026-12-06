/**
 * A single, plain card under a few free tools that relate to a pack. It never covers or delays the tool, makes no
 * urgency claims, and says up front that the pack is paid and the tool stays free.
 */
import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PACKS_LIVE } from '@/lib/packs/live';
import { landlordPath, letterPath, href, type Lang } from '@/lib/packs/routes';

const CARDS: Record<string, { live: keyof typeof PACKS_LIVE; path: (l: Lang) => string; en: [string, string]; fr: [string, string] }> = {
    'fill-pdf-form': {
        live: 'landlord', path: (l) => landlordPath(l),
        en: ['Filling an Ontario N4, N12, N9 or Standard Lease?', 'Our landlord forms pack works out the termination dates from the LTB rules and fills your own official PDF. Paid ($19.99 for 90 days); this tool stays free.'],
        fr: ['Vous remplissez un N4, N12, N9 ou le bail type de l’Ontario?', 'Notre forfait locateur calcule les dates de résiliation selon les règles de la CLI et remplit votre propre PDF officiel. Payant (19,99 $ pour 90 jours); cet outil reste gratuit.'],
    },
    'word-to-pdf': {
        live: 'letters', path: (l) => letterPath(l),
        en: ['Need a statutory declaration or a child travel consent letter?', 'Answer a few questions and get it ready to sign, as PDF and Word. Paid ($12.99 per document); this tool stays free.'],
        fr: ['Besoin d’une déclaration solennelle ou d’une lettre de consentement au voyage?', 'Répondez à quelques questions et obtenez-la prête à signer, en PDF et Word. Payant (12,99 $ par document); cet outil reste gratuit.'],
    },
};

export function PackCrossSell({ slug, lang }: { slug: string; lang: string }) {
    const c = CARDS[slug];
    if (!c || !PACKS_LIVE[c.live] || (lang !== 'en' && lang !== 'fr')) return null;
    const [title, body] = c[lang];
    return (
        <aside aria-label={lang === 'fr' ? 'Forfait connexe' : 'Related pack'} className="mx-auto mt-12 flex max-w-4xl flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900 md:flex-row md:items-center md:justify-between">
            <div>
                <p className="text-lg font-bold text-slate-900 dark:text-white">{title}</p>
                <p className="mt-1 max-w-[65ch] text-slate-600 dark:text-slate-300">{body}</p>
            </div>
            <Link href={href(lang, c.path(lang))} className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 font-bold text-slate-900 hover:bg-slate-50 dark:border-slate-600 dark:text-white dark:hover:bg-slate-800">
                {lang === 'fr' ? 'Voir le forfait' : 'See the pack'}<ArrowRight aria-hidden size={18} />
            </Link>
        </aside>
    );
}
