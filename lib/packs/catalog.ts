/**
 * Packs: one-time-purchase products. Pay once; nothing renews unless the buyer ticks the (unticked by default)
 * monthly box. See docs/packs/BILLING.md for the consent rules.
 *
 * A product grants one or more scopes for a number of days. An extension adds days to a scope the buyer already
 * holds. A monthly plan continues access after the paid period ends, starting only on the day it would have ended.
 * Prices are in CAD cents, before GST/HST (Stripe Tax adds it at checkout).
 */
import type { Locale } from '@/lib/i18n-config';

export type ExamId = 'nacc-psw' | 'rex-pn' | 'nclex-rn';
export const EXAM_IDS: ExamId[] = ['nacc-psw', 'rex-pn', 'nclex-rn'];

export type Scope = `exam:${ExamId}` | 'landlord' | 'letters:statdec' | 'letters:travel';

export type ProductId =
    | `exam:${ExamId}`
    | 'exam:all'
    | `ext:${ExamId}`
    | 'landlord'
    | 'letters:statdec'
    | 'letters:travel'
    | 'letters:both';

export type PlanId = `sub:exam:${ExamId}` | 'sub:exam:all' | 'sub:landlord';

export interface Product {
    id: ProductId;
    pack: 'A' | 'B' | 'C';
    kind: 'base' | 'extension';
    priceCents: number;
    days: number;
    grants: Scope[];
    name: Record<'en' | 'fr', string>;
    /** Env var holding the Stripe Price ID (one-time, CAD). */
    priceEnv: string;
    /** Opt-in monthly plan offered at checkout (unticked by default). */
    plan?: PlanId;
}

export interface Plan {
    id: PlanId;
    priceCents: number;
    grants: Scope[];
    name: Record<'en' | 'fr', string>;
    /** Env var holding the Stripe recurring (monthly) Price ID. */
    priceEnv: string;
}

const envKey = (s: string) => s.replace(/[^a-z0-9]+/gi, '_').toUpperCase();
const ALL_EXAMS: Scope[] = EXAM_IDS.map((e) => `exam:${e}` as Scope);

const exam = (id: ExamId, en: string, fr: string): Product => ({
    id: `exam:${id}`, pack: 'A', kind: 'base', priceCents: 3999, days: 90, grants: [`exam:${id}`],
    name: { en: `${en} exam prep: 90 days`, fr: `Préparation à l'examen ${fr} : 90 jours` },
    priceEnv: `STRIPE_PRICE_EXAM_${envKey(id)}`, plan: `sub:exam:${id}`,
});
const ext = (id: ExamId, en: string, fr: string): Product => ({
    id: `ext:${id}`, pack: 'A', kind: 'extension', priceCents: 1499, days: 60, grants: [`exam:${id}`],
    name: { en: `${en} exam extension: +60 days`, fr: `Prolongation ${fr} : +60 jours` },
    priceEnv: `STRIPE_PRICE_EXT_${envKey(id)}`,
});
const examPlan = (id: ExamId, en: string, fr: string): Plan => ({
    id: `sub:exam:${id}`, priceCents: 999, grants: [`exam:${id}`],
    name: { en: `${en} exam prep: monthly after your 90 days`, fr: `Préparation ${fr} : mensuel après vos 90 jours` },
    priceEnv: `STRIPE_PRICE_SUB_EXAM_${envKey(id)}`,
});

export const PRODUCTS: Record<ProductId, Product> = {
    'exam:nacc-psw': exam('nacc-psw', 'NACC PSW', 'PSSP de la NACC'),
    'exam:rex-pn': exam('rex-pn', 'REx-PN', 'REx-PN'),
    'exam:nclex-rn': exam('nclex-rn', 'NCLEX-RN', 'NCLEX-RN'),
    'exam:all': {
        id: 'exam:all', pack: 'A', kind: 'base', priceCents: 5999, days: 90, grants: ALL_EXAMS,
        name: { en: 'All-exams bundle (NACC PSW, REx-PN, NCLEX-RN): 90 days', fr: 'Forfait tous les examens (PSSP NACC, REx-PN, NCLEX-RN) : 90 jours' },
        priceEnv: 'STRIPE_PRICE_EXAM_ALL', plan: 'sub:exam:all',
    },
    'ext:nacc-psw': ext('nacc-psw', 'NACC PSW', 'PSSP de la NACC'),
    'ext:rex-pn': ext('rex-pn', 'REx-PN', 'REx-PN'),
    'ext:nclex-rn': ext('nclex-rn', 'NCLEX-RN', 'NCLEX-RN'),
    landlord: {
        id: 'landlord', pack: 'B', kind: 'base', priceCents: 1999, days: 90, grants: ['landlord'],
        name: { en: 'Ontario Landlord & Tenant Forms pack: 90 days', fr: 'Forfait formulaires propriétaire-locataire de l\'Ontario : 90 jours' },
        priceEnv: 'STRIPE_PRICE_LANDLORD', plan: 'sub:landlord',
    },
    'letters:statdec': {
        id: 'letters:statdec', pack: 'C', kind: 'base', priceCents: 1299, days: 90, grants: ['letters:statdec'],
        name: { en: 'Statutory declaration builder: 90 days', fr: 'Générateur de déclaration solennelle : 90 jours' },
        priceEnv: 'STRIPE_PRICE_LETTERS_STATDEC',
    },
    'letters:travel': {
        id: 'letters:travel', pack: 'C', kind: 'base', priceCents: 1299, days: 90, grants: ['letters:travel'],
        name: { en: 'Travel consent letter builder: 90 days', fr: 'Générateur de lettre de consentement au voyage : 90 jours' },
        priceEnv: 'STRIPE_PRICE_LETTERS_TRAVEL',
    },
    'letters:both': {
        id: 'letters:both', pack: 'C', kind: 'base', priceCents: 1999, days: 90, grants: ['letters:statdec', 'letters:travel'],
        name: { en: 'Declarations & Letters bundle (both documents): 90 days', fr: 'Forfait déclarations et lettres (les deux documents) : 90 jours' },
        priceEnv: 'STRIPE_PRICE_LETTERS_BOTH',
    },
};

export const PLANS: Record<PlanId, Plan> = {
    'sub:exam:nacc-psw': examPlan('nacc-psw', 'NACC PSW', 'PSSP de la NACC'),
    'sub:exam:rex-pn': examPlan('rex-pn', 'REx-PN', 'REx-PN'),
    'sub:exam:nclex-rn': examPlan('nclex-rn', 'NCLEX-RN', 'NCLEX-RN'),
    'sub:exam:all': {
        id: 'sub:exam:all', priceCents: 1299, grants: ALL_EXAMS,
        name: { en: 'All-exams bundle: monthly after your 90 days', fr: 'Forfait tous les examens : mensuel après vos 90 jours' },
        priceEnv: 'STRIPE_PRICE_SUB_EXAM_ALL',
    },
    'sub:landlord': {
        id: 'sub:landlord', priceCents: 499, grants: ['landlord'],
        name: { en: 'Landlord pack: monthly after your 90 days (unlimited notices, saved properties)', fr: 'Forfait propriétaire : mensuel après vos 90 jours (avis illimités, immeubles enregistrés)' },
        priceEnv: 'STRIPE_PRICE_SUB_LANDLORD',
    },
};

export const isProductId = (v: unknown): v is ProductId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(PRODUCTS, v);
export const isPlanId = (v: unknown): v is PlanId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(PLANS, v);

/** The plan that continues a scope (single-exam plan for an exam scope; the bundle plan is offered to bundle buyers). */
export function planForScope(scope: Scope): PlanId | undefined {
    if (scope === 'landlord') return 'sub:landlord';
    if (scope.startsWith('exam:')) return `sub:${scope}` as PlanId;
    return undefined;
}

export const REFUND_DAYS = 14;
/** A monthly plan with no use for this many days is cancelled before its next charge. */
export const INACTIVITY_CANCEL_DAYS = 30;
/** Days before access ends when the "keep access?" reminders go out (day 75 and day 85 of 90). */
export const EXPIRY_REMINDER_DAYS_LEFT = [15, 5];
/** Notice before the first monthly charge. */
export const FIRST_CHARGE_NOTICE_DAYS = 7;

/** "$39.99" / "39,99 $" */
export function formatPrice(cents: number, lang: Locale): string {
    return new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(cents / 100);
}
