import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { CalendarCheck, FileCheck2, ShieldCheck } from 'lucide-react';
import { PRODUCTS } from '@/lib/packs/catalog';
import { landlordChoices, isMonthlyOn, packMetadata } from '@/lib/packs/pages.server';
import { DISCLAIMER_BC, STR } from '@/lib/packs/strings';
import { LANDLORD_FORMS, formFromSlug, landlordPath, href, absolute, pagePath, type LandlordForm, type Lang } from '@/lib/packs/routes';
import { formCopy, hubCopy } from '@/lib/landlord/copy';
import { PackFrame, breadcrumbLd, faqLd } from '../PackFrame';
import { LandlordTool } from '../landlord/LandlordTool';

const FORMS = Object.keys(LANDLORD_FORMS) as LandlordForm[];
const money = (c: number, lang: Lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(c / 100);
const hubName = (lang: Lang) => (lang === 'fr' ? 'Formulaires locateur-locataire' : 'Landlord & tenant forms');

export const formStaticParams = (lang: Lang) => FORMS.map((f) => ({ form: LANDLORD_FORMS[f][lang] }));

function resolveForm(lang: Lang, slug: string): LandlordForm {
    const f = formFromSlug(lang, slug);
    if (!f) notFound();
    return f;
}

const crumbs = (lang: Lang, extra: { name: string; href?: string }[] = []) => [
    { name: STR[lang].home, href: `/${lang}` },
    { name: lang === 'fr' ? 'Forfaits' : 'Packs', href: href(lang, pagePath(lang, 'packs')) },
    { name: hubName(lang), href: href(lang, landlordPath(lang)) },
    ...extra,
];

export function landlordHubMetadata(lang: Lang): Metadata {
    const c = hubCopy[lang];
    return packMetadata({ lang, en: landlordPath('en'), fr: landlordPath('fr'), title: c.title, description: c.description });
}

export function LandlordHub({ lang }: { lang: Lang }) {
    const fr = lang === 'fr';
    const c = hubCopy[lang];
    const price = money(PRODUCTS.landlord.priceCents, lang);
    return (
        <PackFrame lang={lang} crumbs={crumbs(lang)} disclaimer={DISCLAIMER_BC[lang]}
            jsonLd={[breadcrumbLd([{ name: STR[lang].home, url: absolute(lang, '') }, { name: hubName(lang), url: absolute(lang, landlordPath(lang)) }])]}>
            <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                <h1 className="max-w-[22ch] text-[2.4rem] font-bold leading-[1.1] sm:text-[3rem]">{c.h1}</h1>
                <p className="mt-4 max-w-[62ch] text-[1.2rem] leading-relaxed text-pack-muted">{c.lede}</p>
                <p className="mt-4 text-[1.1rem]"><strong>{fr ? `${price} pour 90 jours, les quatre formulaires.` : `${price} for 90 days, all four forms.`}</strong> {fr ? 'Remplissage et aperçu gratuits; vous payez au téléchargement.' : 'Filling and preview are free; you pay at download.'} {STR[lang].refund14}</p>
                <ul className="mt-10 divide-y divide-pack-rule border-y-2 border-pack-ink">
                    {FORMS.map((f) => {
                        const fc = formCopy(f, lang);
                        return (
                            <li key={f} className="grid gap-3 py-6 sm:grid-cols-[1fr_auto] sm:items-center">
                                <div>
                                    <p className="text-[0.85rem] font-bold uppercase tracking-[0.12em] text-pack-teal">{fc.short}</p>
                                    <h2 className="text-[1.45rem] font-bold"><Link href={href(lang, landlordPath(lang, f))} className="hover:underline">{fc.h1}</Link></h2>
                                    <p className="mt-1 max-w-[62ch] text-pack-muted">{fc.who}</p>
                                </div>
                                <Link href={href(lang, landlordPath(lang, f))} className="pack-btn justify-self-start">{fr ? 'Commencer' : 'Start'}</Link>
                            </li>
                        );
                    })}
                </ul>
                <div className="mt-10 grid gap-6 sm:grid-cols-3">
                    {[
                        [CalendarCheck, fr ? 'Dates selon les règles imprimées' : 'Dates from the printed rules', fr ? 'Délais, jours de livraison, fin de période, règles spéciales de février et mars, jours fériés pour les messagers.' : 'Notice periods, delivery days, end of period, the February and March rules, holidays for courier delivery.'],
                        [FileCheck2, fr ? 'Votre formulaire officiel' : 'Your official form', fr ? 'Vous téléchargez le formulaire vous-même, sur le site du gouvernement. Nous ne le reproduisons jamais.' : 'You download the form yourself, from the government site. We never reproduce it.'],
                        [ShieldCheck, fr ? 'Rien n’est téléversé' : 'Nothing is uploaded', fr ? 'Le PDF est rempli dans votre navigateur. Seul le paiement passe par notre serveur.' : 'The PDF is filled in your browser. Only payment touches our server.'],
                    ].map(([Icon, h, p], i) => {
                        const I = Icon as typeof CalendarCheck;
                        return <div key={i}><I aria-hidden className="h-6 w-6 text-pack-teal" /><h3 className="mt-2 text-[1.1rem] font-bold">{h as string}</h3><p className="mt-1 text-pack-muted">{p as string}</p></div>;
                    })}
                </div>
                <p className="mt-8 text-[0.95rem] text-pack-muted"><Link href={href(lang, pagePath(lang, 'restore'))} className="underline">{STR[lang].restoreCta}</Link></p>
            </div>
        </PackFrame>
    );
}

export function landlordFormMetadata(lang: Lang, slug: string): Metadata {
    const f = resolveForm(lang, slug);
    const c = formCopy(f, lang);
    return packMetadata({ lang, en: landlordPath('en', f), fr: landlordPath('fr', f), title: c.title, description: c.description });
}

export function LandlordFormPage({ lang, slug }: { lang: Lang; slug: string }) {
    const f = resolveForm(lang, slug);
    const fr = lang === 'fr';
    const c = formCopy(f, lang);
    const price = money(PRODUCTS.landlord.priceCents, lang);
    const path = landlordPath(lang, f);
    return (
        <PackFrame lang={lang} crumbs={crumbs(lang, [{ name: c.short }])} disclaimer={DISCLAIMER_BC[lang]}
            jsonLd={[breadcrumbLd([{ name: STR[lang].home, url: absolute(lang, '') }, { name: hubName(lang), url: absolute(lang, landlordPath(lang)) }, { name: c.short, url: absolute(lang, path) }]), faqLd(c.faqs)]}>
            <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                <header className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
                    <div>
                        <h1 className="max-w-[24ch] text-[2.2rem] font-bold leading-[1.12] sm:text-[2.7rem]">{c.h1}</h1>
                        <p className="mt-4 max-w-[62ch] text-[1.15rem] leading-relaxed text-pack-muted">{c.lede}</p>
                        <p className="mt-2 text-[0.98rem]">{c.who}</p>
                    </div>
                    <div className="rounded-lg border-2 border-pack-ink p-4">
                        <p className="text-[1.05rem]"><strong>{fr ? 'Gratuit' : 'Free'}</strong> {fr ? ': remplir et voir l’aperçu complet.' : ': fill in and see the full preview.'}</p>
                        <p className="mt-1 text-[1.05rem]"><strong>{price}</strong> {fr ? ': télécharger, pour 90 jours, N4, N12, N9 et bail type.' : ': download, for 90 days, N4, N12, N9 and Standard Lease.'}</p>
                        <p className="mt-2 text-[0.9rem] text-pack-muted">{STR[lang].refund14}</p>
                    </div>
                </header>

                <section aria-labelledby="rules" className="mt-8 rounded-lg bg-pack-paper p-5">
                    <h2 id="rules" className="text-[1.25rem] font-bold">{fr ? 'Les règles appliquées' : 'The rules we apply'}</h2>
                    <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">{c.rules.map((r) => <li key={r} className="flex gap-2"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-pack-teal" />{r}</li>)}</ul>
                    <p className="mt-3 text-[0.88rem] text-pack-muted">{fr ? 'Sources : formulaires et directives de la CLI (mis à jour en septembre et octobre 2026), Règles de procédure de la CLI. Vérifié le 6 décembre 2026.' : 'Sources: the LTB’s forms and instructions (updated September and October 2026) and the LTB Rules of Procedure. Checked December 6, 2026.'}</p>
                </section>

                <section aria-label={fr ? 'Outil' : 'Tool'} className="mt-10 border-t-2 border-pack-ink pt-8">
                    <LandlordTool form={f} lang={lang} choices={landlordChoices(lang)} monthlyEnabled={isMonthlyOn()} returnPath={`/${lang}/${path}`} />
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

                <nav aria-label={fr ? 'Autres formulaires' : 'Other forms'} className="mt-10">
                    <p className="font-bold">{fr ? 'Autres formulaires' : 'Other forms'}</p>
                    <ul className="mt-2 flex flex-wrap gap-3">{FORMS.filter((x) => x !== f).map((x) => <li key={x}><Link className="text-pack-teal underline" href={href(lang, landlordPath(lang, x))}>{formCopy(x, lang).short}</Link></li>)}</ul>
                </nav>
            </div>
        </PackFrame>
    );
}
