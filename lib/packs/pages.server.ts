/** Data the pack pages need at build time: prices, launch state, metadata with hreflang pairs. */
import 'server-only';
import type { Metadata } from 'next';
import { PRODUCTS, PLANS, type ExamId, type ProductId } from './catalog';
import { examConfig, launchStatus, servableBank } from './bank.server';
import { monthlyEnabled } from './stripe.server';
import { SITE_URL, type Lang } from './routes';
import { examCopy } from './examCopy';
import type { CheckoutChoice } from '@/components/packs/CheckoutBox';

export const isMonthlyOn = () => monthlyEnabled();

export function examChoices(exam: ExamId, lang: Lang): CheckoutChoice[] {
    const one = PRODUCTS[`exam:${exam}` as ProductId];
    const all = PRODUCTS['exam:all'];
    const fr = lang === 'fr';
    const name = examCopy(exam, lang, { items: 0, mockItems: 0, mockMinutes: 0 }).short;
    return [
        { product: one.id, label: fr ? `${name}, 90 jours` : `${name}, 90 days`, priceCents: one.priceCents, monthlyCents: one.plan ? PLANS[one.plan].priceCents : null },
        { product: all.id, label: fr ? 'Les trois examens, 90 jours' : 'All three exams, 90 days', priceCents: all.priceCents, monthlyCents: all.plan ? PLANS[all.plan].priceCents : null, note: fr ? 'PSSP NACC, REx-PN et NCLEX-RN' : 'NACC PSW, REx-PN and NCLEX-RN' },
    ];
}

export function examFacts(exam: ExamId) {
    const cfg = examConfig(exam);
    const status = launchStatus(exam);
    const bank = servableBank(exam);
    const shown = status.drafts ? status.total : status.approved;
    return { cfg, status, bank, counts: { items: shown || cfg.launch.targetItems, mockItems: cfg.mock.items, mockMinutes: cfg.mock.minutes } };
}

/** Content pages are indexable; utility screens (app, printables, success, restore, manage) pass index: false. */
export function packMetadata(o: { lang: Lang; title: string; description: string; en: string; fr: string; index?: boolean }): Metadata {
    const self = o.lang === 'en' ? o.en : o.fr;
    return {
        title: o.title,
        description: o.description,
        alternates: {
            canonical: `${SITE_URL}/${o.lang}/${self}`,
            languages: { 'en-CA': `${SITE_URL}/en/${o.en}`, 'fr-CA': `${SITE_URL}/fr/${o.fr}`, 'x-default': `${SITE_URL}/en/${o.en}` },
        },
        robots: o.index === false ? { index: false, follow: true } : { index: true, follow: true },
        openGraph: { title: o.title, description: o.description, url: `${SITE_URL}/${o.lang}/${self}`, siteName: 'pdfcanada.ca', locale: o.lang === 'fr' ? 'fr_CA' : 'en_CA', type: 'website' },
    };
}

import fs from 'node:fs';
import path from 'node:path';
import { allowDrafts } from './bank.server';

export interface PrintableDoc { review: { status: string }; note: { en: string; fr?: string }; sources: { title: string; url: string }[]; [k: string]: unknown }

/** Printable clinical content follows the same rule as questions: only approved content ships (drafts on previews). */
export function printableContent(name: 'nacc-psw-skills' | 'lab-cheatsheet'): PrintableDoc | null {
    const file = path.join(process.cwd(), 'content', 'packs', 'printables', `${name}.json`);
    const doc = JSON.parse(fs.readFileSync(file, 'utf8')) as PrintableDoc;
    return doc.review.status === 'approved' || (allowDrafts() && doc.review.status !== 'rejected') ? doc : null;
}

export function landlordChoices(lang: Lang): CheckoutChoice[] {
    const p = PRODUCTS.landlord;
    const fr = lang === 'fr';
    return [{ product: p.id, label: fr ? 'N4, N12, N9 et bail type, 90 jours' : 'N4, N12, N9 and Standard Lease, 90 days', priceCents: p.priceCents, monthlyCents: p.plan ? PLANS[p.plan].priceCents : null, note: fr ? 'Avis et baux illimités pendant 90 jours' : 'Unlimited notices and leases for 90 days' }];
}

export function lettersChoices(lang: Lang, doc: 'statdec' | 'travel'): CheckoutChoice[] {
    const fr = lang === 'fr';
    const one = PRODUCTS[`letters:${doc}`];
    const both = PRODUCTS['letters:both'];
    const name = doc === 'statdec' ? (fr ? 'Déclaration solennelle' : 'Statutory declaration') : (fr ? 'Lettre de consentement au voyage' : 'Travel consent letter');
    return [
        { product: one.id, label: fr ? `${name}, 90 jours` : `${name}, 90 days`, priceCents: one.priceCents, monthlyCents: null, note: fr ? 'PDF et Word, téléchargements illimités' : 'PDF and Word, unlimited downloads' },
        { product: both.id, label: fr ? 'Les deux documents, 90 jours' : 'Both documents, 90 days', priceCents: both.priceCents, monthlyCents: null, note: fr ? 'Déclaration solennelle et lettre de consentement' : 'Statutory declaration and travel consent letter' },
    ];
}
