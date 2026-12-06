/**
 * Stripe for Packs. Stripe is the only record of purchases: one-time PaymentIntents and monthly Subscriptions carry
 * metadata { eh: <keyed email hash>, product | plan }, and entitlements are recomputed from them on demand
 * (lib/packs/entitlements.ts). No database, no accounts.
 */
import 'server-only';
import Stripe from 'stripe';
import { PLANS, PRODUCTS, isPlanId, isProductId, type PlanId, type ProductId, type Scope } from './catalog';
import { computeEntitlements, type Entitlement, type Purchase } from './entitlements';
import { emailHash, progressId, signToken } from './crypto.server';
import { DEFAULT_PRICE_IDS } from './stripe-prices';
import { pagePath, SITE_URL, type Lang } from './routes';

let client: Stripe | null = null;
export function stripe(): Stripe {
    if (!client) {
        const key = process.env.STRIPE_SECRET_KEY;
        if (!key) throw new Error('STRIPE_SECRET_KEY is not set');
        client = new Stripe(key, { appInfo: { name: 'pdfcanada-packs' }, maxNetworkRetries: 2 });
    }
    return client;
}
export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);
const liveKey = () => (process.env.STRIPE_SECRET_KEY || '').startsWith('sk_live') || (process.env.STRIPE_SECRET_KEY || '').startsWith('rk_live');

/** Env var first (lets test mode use test prices), then the live IDs created for the catalog. */
export function priceId(id: ProductId | PlanId): string | null {
    const def = isPlanId(id) ? PLANS[id] : PRODUCTS[id as ProductId];
    return process.env[def.priceEnv] || (liveKey() ? DEFAULT_PRICE_IDS[id] : undefined) || null;
}

const taxEnabled = () => process.env.STRIPE_AUTOMATIC_TAX !== '0';
/** Monthly plans need the activity store (inactivity auto-cancel) and the daily job (7-day notice). */
export const monthlyEnabled = () => process.env.PACKS_MONTHLY_ENABLED === '1';

const DAY = 86400;
const now = () => Math.floor(Date.now() / 1000);
const BUSINESS_FOOTER = process.env.PACKS_BUSINESS_FOOTER || 'pdfcanada.ca · support@pdfcanada.ca';

const successUrl = (lang: Lang) => `${SITE_URL}/${lang}/${pagePath(lang, 'success')}?session_id={CHECKOUT_SESSION_ID}`;
const fmtDate = (sec: number, lang: Lang) => new Date(sec * 1000).toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Toronto' });
const money = (cents: number, lang: Lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(cents / 100);

export interface CheckoutInput {
    product: ProductId;
    /** Buyer ticked "continue monthly after my 90 days" (unticked by default). */
    monthly: boolean;
    lang: Lang;
    cancelPath: string;
    email?: string;
}

export async function createCheckout(input: CheckoutInput): Promise<string> {
    const product = PRODUCTS[input.product];
    const plan = input.monthly && product.plan && monthlyEnabled() ? PLANS[product.plan] : null;
    const basePrice = priceId(product.id);
    if (!basePrice) throw new Error(`No Stripe price for ${product.id} (set ${product.priceEnv})`);
    const planPrice = plan ? priceId(plan.id) : null;
    if (plan && !planPrice) throw new Error(`No Stripe price for ${plan.id} (set ${plan.priceEnv})`);
    const lang = input.lang;
    const metadata = { product: product.id, plan: plan?.id ?? '', lang, src: 'pdfcanada-packs' };
    const accessEnds = now() + product.days * DAY;

    const common: Stripe.Checkout.SessionCreateParams = {
        locale: lang === 'fr' ? 'fr-CA' : 'en',
        success_url: successUrl(lang),
        cancel_url: `${SITE_URL}${input.cancelPath}`,
        automatic_tax: { enabled: taxEnabled() },
        billing_address_collection: taxEnabled() ? 'required' : 'auto',
        customer_email: input.email,
        metadata,
    };

    if (!plan) {
        const session = await stripe().checkout.sessions.create({
            ...common,
            mode: 'payment',
            line_items: [{ price: basePrice, quantity: 1 }],
            customer_creation: 'if_required',
            payment_intent_data: { metadata, description: product.name[lang] },
            invoice_creation: { enabled: true, invoice_data: { description: product.name[lang], metadata, footer: BUSINESS_FOOTER } },
            custom_text: {
                submit: {
                    message: lang === 'fr'
                        ? `Paiement unique. Aucun abonnement, rien à annuler. Accès jusqu'au ${fmtDate(accessEnds, lang)}. Remboursement sans questions pendant 14 jours.`
                        : `One-time payment. No subscription, nothing to cancel. Access until ${fmtDate(accessEnds, lang)}. 14-day no-questions refund.`,
                },
            },
        });
        return session.url!;
    }

    // Monthly opt-in: the one-time price is charged today; the plan's first charge happens when the 90 days end
    // (trial_end). The buyer agreed to this by ticking the box on our page, and Stripe shows it again here.
    const session = await stripe().checkout.sessions.create({
        ...common,
        mode: 'subscription',
        line_items: [{ price: basePrice, quantity: 1 }, { price: planPrice!, quantity: 1 }],
        payment_method_collection: 'always',
        subscription_data: { trial_end: accessEnds, metadata, description: plan.name[lang] },
        custom_text: {
            submit: {
                message: lang === 'fr'
                    ? `Aujourd'hui : ${money(product.priceCents, lang)} + taxes pour 90 jours. Vous avez choisi de continuer au mois : ${money(plan.priceCents, lang)}/mois + taxes à partir du ${fmtDate(accessEnds, lang)}, jusqu'à ce que vous annuliez. Courriel de rappel 7 jours avant le premier prélèvement; annulation en un clic; annulé automatiquement après 30 jours sans utilisation.`
                    : `Today: ${money(product.priceCents, lang)} + tax for 90 days. You chose to continue monthly: ${money(plan.priceCents, lang)}/month + tax starting ${fmtDate(accessEnds, lang)}, until you cancel. We email you 7 days before the first charge; cancel in one click; it cancels itself after 30 days without use.`,
            },
        },
    });
    return session.url!;
}

/** Opt in to a monthly plan later (from the day-75/85 reminder): billing starts when current access ends. */
export async function createContinuationCheckout(input: { plan: PlanId; eh: string; email?: string; lang: Lang; currentExp: number; cancelPath: string }): Promise<string> {
    const plan = PLANS[input.plan];
    const price = priceId(plan.id);
    if (!price) throw new Error(`No Stripe price for ${plan.id}`);
    const lang = input.lang;
    // Checkout needs a trial end at least 48 h ahead; if access ends sooner, the buyer gets the extra hours free.
    const start = Math.max(input.currentExp, now() + 49 * 3600);
    const metadata = { plan: plan.id, product: '', lang, eh: input.eh, continuation: '1', src: 'pdfcanada-packs' };
    const session = await stripe().checkout.sessions.create({
        mode: 'subscription',
        locale: lang === 'fr' ? 'fr-CA' : 'en',
        success_url: successUrl(lang),
        cancel_url: `${SITE_URL}${input.cancelPath}`,
        automatic_tax: { enabled: taxEnabled() },
        billing_address_collection: taxEnabled() ? 'required' : 'auto',
        customer_email: input.email,
        line_items: [{ price, quantity: 1 }],
        payment_method_collection: 'always',
        subscription_data: { trial_end: start, metadata, description: plan.name[lang] },
        metadata,
        custom_text: {
            submit: {
                message: lang === 'fr'
                    ? `Rien n'est facturé aujourd'hui. ${money(plan.priceCents, lang)}/mois + taxes à partir du ${fmtDate(start, lang)}, jusqu'à ce que vous annuliez. Rappel 7 jours avant; annulation en un clic.`
                    : `Nothing is charged today. ${money(plan.priceCents, lang)}/month + tax starting ${fmtDate(start, lang)}, until you cancel. Reminder 7 days before; cancel in one click.`,
            },
        },
    });
    return session.url!;
}

async function invoicePaymentIntent(invoiceId: string): Promise<string | null> {
    const list = await stripe().invoicePayments.list({ invoice: invoiceId, limit: 5 });
    for (const p of list.data) {
        const pi = p.payment?.payment_intent;
        if (pi) return typeof pi === 'string' ? pi : pi.id;
    }
    return null;
}

export interface TaggedSession {
    email: string;
    eh: string;
    lang: Lang;
    product: ProductId | null;
    plan: PlanId | null;
    purchases: Purchase[];
    /** Set once the confirmation email has gone out (idempotency across webhook retries and the success page). */
    emailed: boolean;
    markEmailed: () => Promise<void>;
    subscriptionId: string | null;
}

/**
 * Write the buyer's email hash onto the paid PaymentIntent / Subscription (idempotent), and return the purchases this
 * session created. Called from the webhook and the success page, whichever runs first.
 */
export async function tagSession(sessionId: string): Promise<TaggedSession | null> {
    const s = await stripe().checkout.sessions.retrieve(sessionId, { expand: ['subscription'] });
    if (s.status !== 'complete' || (s.payment_status !== 'paid' && s.payment_status !== 'no_payment_required')) return null;
    const email = s.customer_details?.email || s.customer_email;
    if (!email) return null;
    const md = s.metadata || {};
    // A continuation started from the app or a reminder keeps the original buyer's hash, even if they typed another email.
    const eh = md.continuation === '1' && /^[0-9a-f]{40}$/.test(md.eh || '') ? md.eh : emailHash(email);
    const lang: Lang = md.lang === 'fr' ? 'fr' : 'en';
    const product = isProductId(md.product) ? md.product : null;
    const plan = isPlanId(md.plan) ? md.plan : null;
    const purchases: Purchase[] = [];
    let piId: string | null = null;
    let emailed = false;

    if (s.mode === 'payment' && s.payment_intent) {
        piId = typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent.id;
    } else if (s.mode === 'subscription' && s.invoice) {
        piId = await invoicePaymentIntent(typeof s.invoice === 'string' ? s.invoice : s.invoice.id);
    }
    if (piId && product) {
        const pi = await stripe().paymentIntents.retrieve(piId);
        emailed = pi.metadata?.emailed === '1';
        if (pi.metadata?.eh !== eh || pi.metadata?.product !== product) {
            await stripe().paymentIntents.update(piId, { metadata: { eh, product, lang, src: 'pdfcanada-packs' } });
        }
        purchases.push({ id: piId, product, created: pi.created, refunded: false });
    }

    const sub = s.subscription && typeof s.subscription !== 'string' ? s.subscription : null;
    if (sub && plan) {
        if (sub.metadata?.eh !== eh) await stripe().subscriptions.update(sub.id, { metadata: { ...sub.metadata, eh, plan } });
        if (!piId) emailed = sub.metadata?.emailed === '1';
        purchases.push(subscriptionPurchase(sub, plan));
    }

    return {
        email, eh, lang, product, plan, purchases, emailed,
        subscriptionId: sub?.id ?? null,
        markEmailed: async () => {
            if (piId) await stripe().paymentIntents.update(piId, { metadata: { emailed: '1' } });
            else if (sub) await stripe().subscriptions.update(sub.id, { metadata: { emailed: '1' } });
        },
    };
}

const periodEnd = (sub: Stripe.Subscription) => Math.max(0, ...sub.items.data.map((i) => i.current_period_end || 0));

/** What a subscription pays for: through its trial while trialing, its paid period while active, up to its end once ended. */
function subscriptionPurchase(sub: Stripe.Subscription, plan: PlanId): Purchase {
    let until = 0;
    if (sub.status === 'trialing') until = sub.trial_end || 0;
    else if (sub.status === 'active') until = periodEnd(sub);
    else if (sub.status === 'canceled') until = Math.min(sub.ended_at || 0, Math.max(periodEnd(sub), sub.trial_end || 0));
    return { id: sub.id, product: plan, created: sub.created, refunded: false, until };
}

export interface SubscriptionInfo {
    id: string;
    plan: PlanId;
    status: Stripe.Subscription.Status;
    /** First charge date while trialing. */
    trialEnd: number | null;
    currentPeriodEnd: number;
    cancelAtPeriodEnd: boolean;
    cancelAt: number | null;
    priceCents: number;
}

export interface BuyerState {
    purchases: Purchase[];
    subscriptions: SubscriptionInfo[];
}

/** Every purchase and plan for a buyer, from Stripe search (eventually consistent, so callers merge fresh ones). */
export async function buyerState(eh: string): Promise<BuyerState> {
    if (!/^[a-f0-9]{16,64}$/.test(eh)) return { purchases: [], subscriptions: [] };
    const [pis, subs] = await Promise.all([
        stripe().paymentIntents.search({ query: `metadata['eh']:'${eh}' AND status:'succeeded'`, limit: 100, expand: ['data.latest_charge'] }),
        stripe().subscriptions.search({ query: `metadata['eh']:'${eh}'`, limit: 100 }),
    ]);
    const purchases: Purchase[] = [];
    for (const pi of pis.data) {
        const product = pi.metadata?.product;
        if (!isProductId(product)) continue;
        const charge = pi.latest_charge && typeof pi.latest_charge !== 'string' ? pi.latest_charge : null;
        purchases.push({ id: pi.id, product, created: pi.created, refunded: Boolean(charge?.refunded) });
    }
    const subscriptions: SubscriptionInfo[] = [];
    for (const sub of subs.data) {
        const plan = sub.metadata?.plan;
        if (!isPlanId(plan)) continue;
        purchases.push(subscriptionPurchase(sub, plan));
        subscriptions.push({
            id: sub.id, plan, status: sub.status, trialEnd: sub.trial_end, currentPeriodEnd: periodEnd(sub),
            cancelAtPeriodEnd: sub.cancel_at_period_end, cancelAt: sub.cancel_at, priceCents: PLANS[plan].priceCents,
        });
    }
    return { purchases, subscriptions };
}

export interface IssuedToken { scope: Scope; exp: number; token: string }

export function issueTokens(eh: string, purchases: Purchase[]): { tokens: IssuedToken[]; entitlements: Entitlement[] } {
    const entitlements = computeEntitlements(purchases).filter((e) => e.exp > now());
    const tokens = entitlements.map((e) => ({
        scope: e.scope,
        exp: e.exp,
        token: signToken({ scope: e.scope, exp: e.exp, eh, sid: progressId(eh, e.scope), pis: e.purchaseIds.slice(-10) }),
    }));
    return { tokens, entitlements };
}

/** Plans that renew (or will start renewing) and are not already set to cancel. */
export const liveSubscriptions = (subs: SubscriptionInfo[]) => subs.filter((s) => (s.status === 'trialing' || s.status === 'active' || s.status === 'past_due') && !s.cancelAtPeriodEnd);

/** Cancel at the end of what is already paid for: a buyer never loses days they paid for. */
export async function cancelAtPeriodEnd(subId: string, reason: string): Promise<void> {
    const sub = await stripe().subscriptions.retrieve(subId);
    if (sub.status === 'canceled' || sub.cancel_at_period_end) return;
    await stripe().subscriptions.update(subId, { cancel_at_period_end: true, metadata: { ...sub.metadata, cancel_reason: reason } });
}

export async function resumeSubscription(subId: string): Promise<void> {
    await stripe().subscriptions.update(subId, { cancel_at_period_end: false });
}

/**
 * Refund the latest monthly charge (no questions asked) and end the plan now, since that month is no longer paid.
 * Only the latest monthly charge, within 14 days. 'none' while still in the first paid period.
 */
export async function refundLatestMonthly(subId: string, maxAgeDays = 14): Promise<'refunded' | 'none' | 'too-old'> {
    const invoices = await stripe().invoices.list({ subscription: subId, status: 'paid', limit: 10 });
    const latest = invoices.data.find((i) => i.billing_reason === 'subscription_cycle' && i.amount_paid > 0);
    if (!latest) return 'none';
    if (latest.created < now() - maxAgeDays * DAY) return 'too-old';
    const pi = await invoicePaymentIntent(latest.id!);
    if (!pi) return 'none';
    await stripe().refunds.create({ payment_intent: pi, reason: 'requested_by_customer', metadata: { src: 'pdfcanada-packs', kind: 'latest-monthly' } });
    await stripe().subscriptions.cancel(subId, { prorate: false });
    return 'refunded';
}

/** Billing email for a subscription (for notices). */
export async function subscriptionEmail(sub: Stripe.Subscription): Promise<string | null> {
    const cust = typeof sub.customer === 'string' ? await stripe().customers.retrieve(sub.customer) : sub.customer;
    if (!cust || ('deleted' in cust && cust.deleted)) return null;
    return (cust as Stripe.Customer).email;
}

export { fmtDate, money };
