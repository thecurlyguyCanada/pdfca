import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ExternalLink, FileText, PenLine, ShieldCheck } from 'lucide-react';
import { PRODUCTS } from '@/lib/packs/catalog';
import { lettersChoices, packMetadata } from '@/lib/packs/pages.server';
import { DISCLAIMER_BC, STR } from '@/lib/packs/strings';
import { LETTER_DOCS, docFromSlug, letterPath, href, absolute, pagePath, type LetterDoc, type Lang } from '@/lib/packs/routes';
import { docCopy, lettersHubCopy, EVIDENCE_ACT, GC_TEMPLATE } from '@/lib/letters/copy';
import { PackFrame, breadcrumbLd, faqLd } from '../PackFrame';
import { LettersTool } from '../letters/LettersTool';

const DOCS = Object.keys(LETTER_DOCS) as LetterDoc[];
const money = (c: number, lang: Lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(c / 100);
const hubName = (lang: Lang) => (lang === 'fr' ? 'Déclarations et lettres' : 'Declarations & letters');

export const docStaticParams = (lang: Lang) => DOCS.map((d) => ({ doc: LETTER_DOCS[d][lang] }));

function resolveDoc(lang: Lang, slug: string): LetterDoc {
    const d = docFromSlug(lang, slug);
    if (!d) notFound();
    return d;
}

const crumbs = (lang: Lang, extra: { name: string; href?: string }[] = []) => [
    { name: STR[lang].home, href: `/${lang}` },
    { name: lang === 'fr' ? 'Forfaits' : 'Packs', href: href(lang, pagePath(lang, 'packs')) },
    { name: hubName(lang), href: href(lang, letterPath(lang)) },
    ...extra,
];

export function lettersHubMetadata(lang: Lang): Metadata {
    const c = lettersHubCopy[lang];
    return packMetadata({ lang, en: letterPath('en'), fr: letterPath('fr'), title: c.title, description: c.description });
}

export function LettersHub({ lang }: { lang: Lang }) {
    const fr = lang === 'fr';
    const c = lettersHubCopy[lang];
    const one = money(PRODUCTS['letters:statdec'].priceCents, lang), both = money(PRODUCTS['letters:both'].priceCents, lang);
    return (
        <PackFrame lang={lang} crumbs={crumbs(lang)} disclaimer={DISCLAIMER_BC[lang]}
            jsonLd={[breadcrumbLd([{ name: STR[lang].home, url: absolute(lang, '') }, { name: hubName(lang), url: absolute(lang, letterPath(lang)) }])]}>
            <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                <h1 className="max-w-[22ch] text-[2.4rem] font-bold leading-[1.1] sm:text-[3rem]">{c.h1}</h1>
                <p className="mt-4 max-w-[62ch] text-[1.2rem] leading-relaxed text-pack-muted">{c.lede}</p>
                <p className="mt-4 text-[1.1rem]"><strong>{fr ? `${one} par document, ${both} pour les deux, 90 jours.` : `${one} per document, ${both} for both, 90 days.`}</strong> {STR[lang].refund14}</p>
                <ul className="mt-10 divide-y divide-pack-rule border-y-2 border-pack-ink">
                    {DOCS.map((d) => {
                        const dc = docCopy(d, lang);
                        return (
                            <li key={d} className="grid gap-3 py-6 sm:grid-cols-[1fr_auto] sm:items-center">
                                <div>
                                    <p className="text-[0.85rem] font-bold uppercase tracking-[0.12em] text-pack-teal">{dc.short}</p>
                                    <h2 className="text-[1.45rem] font-bold"><Link href={href(lang, letterPath(lang, d))} className="hover:underline">{dc.h1}</Link></h2>
                                    <p className="mt-1 max-w-[62ch] text-pack-muted">{dc.who}</p>
                                </div>
                                <Link href={href(lang, letterPath(lang, d))} className="pack-btn justify-self-start">{fr ? 'Commencer' : 'Start'}</Link>
                            </li>
                        );
                    })}
                </ul>
                <div className="mt-10 grid gap-6 sm:grid-cols-3">
                    {[
                        [PenLine, fr ? 'Prêt à signer' : 'Ready to sign', fr ? 'Lignes de signature, témoin et commissaire au bon endroit. Vous signez au bon moment, devant la bonne personne.' : 'Signature, witness and commissioner lines in the right places. You sign at the right moment, in front of the right person.'],
                        [FileText, fr ? 'PDF et Word' : 'PDF and Word', fr ? 'Le PDF pour imprimer, le fichier Word pour ajuster une phrase.' : 'PDF to print, Word to adjust a sentence.'],
                        [ShieldCheck, fr ? 'Rien n’est téléversé' : 'Nothing is uploaded', fr ? 'Les documents sont créés dans votre navigateur. Seul le paiement passe par notre serveur.' : 'Documents are created in your browser. Only payment touches our server.'],
                    ].map(([Icon, h, p], i) => {
                        const I = Icon as typeof PenLine;
                        return <div key={i}><I aria-hidden className="h-6 w-6 text-pack-teal" /><h3 className="mt-2 text-[1.1rem] font-bold">{h as string}</h3><p className="mt-1 text-pack-muted">{p as string}</p></div>;
                    })}
                </div>
                <p className="mt-8 text-[0.95rem] text-pack-muted"><Link href={href(lang, pagePath(lang, 'restore'))} className="underline">{STR[lang].restoreCta}</Link></p>
            </div>
        </PackFrame>
    );
}

export function letterDocMetadata(lang: Lang, slug: string): Metadata {
    const d = resolveDoc(lang, slug);
    const c = docCopy(d, lang);
    return packMetadata({ lang, en: letterPath('en', d), fr: letterPath('fr', d), title: c.title, description: c.description });
}

export function LetterDocPage({ lang, slug }: { lang: Lang; slug: string }) {
    const d = resolveDoc(lang, slug);
    const fr = lang === 'fr';
    const c = docCopy(d, lang);
    const price = money(PRODUCTS[`letters:${d}`].priceCents, lang), both = money(PRODUCTS['letters:both'].priceCents, lang);
    const path = letterPath(lang, d);
    const other = DOCS.find((x) => x !== d)!;
    const source = d === 'statdec'
        ? { href: EVIDENCE_ACT[lang], label: fr ? 'Loi sur la preuve au Canada, art. 41' : 'Canada Evidence Act, s. 41' }
        : { href: GC_TEMPLATE[lang], label: fr ? 'voyage.gc.ca : lettre de consentement' : 'travel.gc.ca: consent letter' };
    return (
        <PackFrame lang={lang} crumbs={crumbs(lang, [{ name: c.short }])} disclaimer={DISCLAIMER_BC[lang]}
            jsonLd={[breadcrumbLd([{ name: STR[lang].home, url: absolute(lang, '') }, { name: hubName(lang), url: absolute(lang, letterPath(lang)) }, { name: c.short, url: absolute(lang, path) }]), faqLd(c.faqs)]}>
            <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                <header className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
                    <div>
                        <h1 className="max-w-[24ch] text-[2.2rem] font-bold leading-[1.12] sm:text-[2.7rem]">{c.h1}</h1>
                        <p className="mt-4 max-w-[62ch] text-[1.15rem] leading-relaxed text-pack-muted">{c.lede}</p>
                        <p className="mt-2 text-[0.98rem]">{c.who}</p>
                    </div>
                    <div className="rounded-lg border-2 border-pack-ink p-4">
                        <p className="text-[1.05rem]"><strong>{fr ? 'Gratuit' : 'Free'}</strong> {fr ? ': remplir et voir l’aperçu complet.' : ': fill in and see the full preview.'}</p>
                        <p className="mt-1 text-[1.05rem]"><strong>{price}</strong> {fr ? ': PDF et Word, 90 jours.' : ': PDF and Word, 90 days.'} {fr ? `Les deux documents : ${both}.` : `Both documents: ${both}.`}</p>
                        <p className="mt-2 text-[0.9rem] text-pack-muted">{STR[lang].refund14}</p>
                    </div>
                </header>

                <section aria-labelledby="what" className="mt-8 rounded-lg bg-pack-paper p-5">
                    <h2 id="what" className="text-[1.25rem] font-bold">{fr ? 'Ce que contient le document' : 'What the document includes'}</h2>
                    <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">{c.points.map((r) => <li key={r} className="flex gap-2"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-pack-teal" />{r}</li>)}</ul>
                    <p className="mt-3 text-[0.88rem] text-pack-muted">{fr ? 'Source : ' : 'Source: '}<a className="inline-flex items-center gap-1 underline" href={source.href} target="_blank" rel="noopener noreferrer">{source.label}<ExternalLink aria-hidden className="h-3.5 w-3.5" /></a>. {fr ? 'Vérifié le 6 décembre 2026.' : 'Checked December 6, 2026.'}</p>
                </section>

                <section aria-label={fr ? 'Outil' : 'Tool'} className="mt-10 border-t-2 border-pack-ink pt-8">
                    <LettersTool doc={d} lang={lang} choices={lettersChoices(lang, d)} returnPath={`/${lang}/${path}`} />
                </section>

                <section aria-labelledby="faq" className="mt-16 max-w-3xl">
                    <h2 id="faq" className="text-[1.6rem] font-bold">{fr ? 'Questions fréquentes' : 'Questions people ask'}</h2>
                    <div className="mt-3 divide-y divide-pack-rule border-y border-pack-rule">
                        {c.faqs.map((q) => (
                            <details key={q.q} className="group py-3">
                                <summary className="cursor-pointer list-none font-bold"><span aria-hidden className="mr-2 inline-block transition-transform group-open:rotate-90">›</span>{q.q}</summary>
                                <p className="mt-2 max-w-[65ch] text-pack-muted">{q.a}</p>
                            </details>
                        ))}
                    </div>
                </section>

                <p className="mt-10"><span className="font-bold">{fr ? 'Aussi : ' : 'Also: '}</span><Link className="text-pack-teal underline" href={href(lang, letterPath(lang, other))}>{docCopy(other, lang).short}</Link></p>
            </div>
        </PackFrame>
    );
}
