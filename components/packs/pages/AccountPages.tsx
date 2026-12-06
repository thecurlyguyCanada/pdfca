/** Packs hub, success, restore and manage pages (shared by the English and French route folders). */
import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { PRODUCTS, EXAM_IDS } from '@/lib/packs/catalog';
import { packMetadata, examFacts } from '@/lib/packs/pages.server';
import { DISCLAIMER_A, DISCLAIMER_BC, STR } from '@/lib/packs/strings';
import { examPath, href, landlordPath, letterPath, pagePath, type Lang, type PageKey } from '@/lib/packs/routes';
import { examCopy } from '@/lib/packs/examCopy';
import { PackFrame } from '../PackFrame';
import { SuccessScreen, RestoreScreen, ManageScreen } from '../AccountScreens';
import { PACKS_LIVE } from '@/lib/packs/live';

const money = (c: number, lang: Lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(c / 100);

const titles: Record<'packs' | 'success' | 'restore' | 'manage', { en: string; fr: string }> = {
    packs: { en: 'Packs: exam prep and document builders | pdfcanada.ca', fr: 'Forfaits : préparation aux examens et générateurs de documents | pdfcanada.ca' },
    success: { en: 'Thank you | pdfcanada.ca', fr: 'Merci | pdfcanada.ca' },
    restore: { en: 'Restore your access | pdfcanada.ca', fr: 'Restaurer votre accès | pdfcanada.ca' },
    manage: { en: 'Manage monthly plans | pdfcanada.ca', fr: 'Gérer les forfaits mensuels | pdfcanada.ca' },
};

export function accountMetadata(lang: Lang, key: 'packs' | 'success' | 'restore' | 'manage'): Metadata {
    return packMetadata({
        lang, en: pagePath('en', key as PageKey), fr: pagePath('fr', key as PageKey), title: titles[key][lang],
        description: key === 'packs'
            ? (lang === 'fr' ? 'Outils payants facultatifs de pdfcanada.ca : préparation aux examens de soins, formulaires de locateur et lettres. Prix affiché, paiement unique, remboursement 14 jours. Les outils PDF gratuits restent gratuits.' : 'Optional paid tools from pdfcanada.ca: care exam prep, landlord forms and letters. Price shown up front, one-time payment, 14-day refund. The free PDF tools stay free.')
            : titles[key][lang],
        index: key === 'packs',
    });
}

export function PacksHub({ lang }: { lang: Lang }) {
    const fr = lang === 'fr';
    const s = STR[lang];
    const rows = [
        { live: true, title: fr ? 'Préparation aux examens de soins' : 'Nursing and care exam prep', body: fr ? 'PSSP de la NACC, REx-PN et NCLEX-RN. Diagnostic gratuit, puis banque complète, examen simulé et bilan.' : 'NACC PSW, REx-PN and NCLEX-RN. Free diagnostic, then the full bank, a timed mock and a readiness report.', price: fr ? `À partir de ${money(PRODUCTS['exam:nacc-psw'].priceCents, lang)} pour 90 jours` : `From ${money(PRODUCTS['exam:nacc-psw'].priceCents, lang)} for 90 days`, href: href(lang, pagePath(lang, 'examHub')), extra: EXAM_IDS.map((e) => ({ label: examCopy(e, lang, examFacts(e).counts).short, href: href(lang, examPath(lang, e)) })) },
        { live: PACKS_LIVE.landlord, title: fr ? 'Formulaires locateur-locataire (Ontario)' : 'Landlord & tenant forms (Ontario)', body: fr ? 'N4, N9, N12 et bail type : dates calculées, votre propre PDF officiel rempli dans votre navigateur.' : 'N4, N9, N12 and the standard lease: dates worked out for you, your own official PDF filled in your browser.', price: `${money(PRODUCTS.landlord.priceCents, lang)} ${fr ? 'pour 90 jours' : 'for 90 days'}`, href: href(lang, landlordPath(lang)), extra: (['n4', 'n12', 'n9', 'lease'] as const).map((f) => ({ label: f === 'lease' ? (fr ? 'Bail type' : 'Standard Lease') : f.toUpperCase(), href: href(lang, landlordPath(lang, f)) })) },
        { live: PACKS_LIVE.letters, title: fr ? 'Déclarations et lettres' : 'Declarations & letters', body: fr ? 'Déclaration solennelle et lettre de consentement au voyage pour enfant, en PDF et Word.' : 'Statutory declaration and child travel consent letter, as PDF and Word.', price: fr ? `${money(PRODUCTS['letters:statdec'].priceCents, lang)} par document, ${money(PRODUCTS['letters:both'].priceCents, lang)} les deux` : `${money(PRODUCTS['letters:statdec'].priceCents, lang)} per document, ${money(PRODUCTS['letters:both'].priceCents, lang)} for both`, href: href(lang, letterPath(lang)), extra: (['statdec', 'travel'] as const).map((d) => ({ label: d === 'statdec' ? (fr ? 'Déclaration solennelle' : 'Statutory declaration') : (fr ? 'Lettre de consentement' : 'Travel consent letter'), href: href(lang, letterPath(lang, d)) })) },
    ];
    return (
        <PackFrame lang={lang} crumbs={[{ name: s.home, href: `/${lang}` }, { name: s.packs }]} disclaimer={`${DISCLAIMER_A[lang]} ${DISCLAIMER_BC[lang]}`}>
            <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                <h1 className="max-w-[22ch] text-[2.4rem] font-bold leading-[1.1] sm:text-[3rem]">{fr ? 'Forfaits : des outils payants facultatifs' : 'Packs: optional paid tools'}</h1>
                <p className="mt-4 max-w-[62ch] text-[1.15rem] leading-relaxed text-pack-muted">{fr ? 'Tous les outils PDF gratuits restent gratuits. Les forfaits sont des outils plus poussés, avec le prix affiché d’avance, un paiement unique et un remboursement complet dans les 14 jours. Vos documents ne quittent jamais votre appareil.' : 'Every free PDF tool stays free. Packs are deeper tools, with the price shown up front, a one-time payment and a full refund within 14 days. Your documents never leave your device.'}</p>
                <ul className="mt-10 divide-y divide-pack-rule border-y-2 border-pack-ink">
                    {rows.filter((r) => r.live).map((r) => (
                        <li key={r.title} className="grid gap-3 py-7 sm:grid-cols-[1fr_auto] sm:items-center">
                            <div>
                                <h2 className="text-[1.5rem] font-bold"><Link href={r.href} className="hover:underline">{r.title}</Link></h2>
                                <p className="mt-1 max-w-[62ch]">{r.body}</p>
                                <p className="mt-2 text-[0.95rem] text-pack-muted">{r.price}</p>
                                {r.extra.length > 0 && <p className="mt-2 flex flex-wrap gap-x-4 text-[0.95rem]">{r.extra.map((x) => <Link key={x.href} href={x.href} className="text-pack-teal underline underline-offset-2">{x.label}</Link>)}</p>}
                            </div>
                            <Link href={r.href} className="pack-btn-quiet">{fr ? 'Voir' : 'See it'}</Link>
                        </li>
                    ))}
                </ul>
                <p className="mt-6"><Link className="text-pack-teal underline" href={href(lang, pagePath(lang, 'restore'))}>{s.restoreCta}</Link> · <Link className="text-pack-teal underline" href={href(lang, pagePath(lang, 'manage'))}>{s.manage}</Link></p>
            </div>
        </PackFrame>
    );
}

export function AccountPage({ lang, kind }: { lang: Lang; kind: 'success' | 'restore' | 'manage' }) {
    const s = STR[lang];
    const name = { success: lang === 'fr' ? 'Merci' : 'Thank you', restore: s.restoreCta, manage: s.manage }[kind];
    return (
        <PackFrame lang={lang} crumbs={[{ name: s.home, href: `/${lang}` }, { name: s.packs, href: href(lang, pagePath(lang, 'packs')) }, { name }]} disclaimer={`${DISCLAIMER_A[lang]} ${DISCLAIMER_BC[lang]}`}>
            <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                {kind === 'success' ? <SuccessScreen lang={lang} /> : kind === 'restore' ? <RestoreScreen lang={lang} /> : <ManageScreen lang={lang} />}
            </div>
        </PackFrame>
    );
}
