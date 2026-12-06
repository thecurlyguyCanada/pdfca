import type Stripe from 'stripe';
import { stripe } from '@/lib/packs/stripe.server';
import { processPaidSession } from '@/lib/packs/purchase.server';
import { kvGet, kvSet } from '@/lib/packs/kv.server';
import { sendEmail, emailConfigured, manageUrl } from '@/lib/packs/email.server';
import { manageCap } from '@/lib/packs/links.server';
import { emailHash } from '@/lib/packs/crypto.server';
import { isPlanId, PLANS } from '@/lib/packs/catalog';
import { fmtDate, money } from '@/lib/packs/stripe.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Stripe webhook: signature-verified and idempotent. Entitlements are recomputed from Stripe on demand, so handlers
 * only tag purchases, send email once (Resend idempotency keys + metadata flags) and record refund revocations. A
 * replayed event does the same work again with the same result.
 */
export async function POST(req: Request) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) return new Response('webhook not configured', { status: 503 });
    const sig = req.headers.get('stripe-signature');
    const body = await req.text();
    let event: Stripe.Event;
    try {
        event = stripe().webhooks.constructEvent(body, sig || '', secret);
    } catch {
        return new Response('bad signature', { status: 400 });
    }
    if (await kvGet(`evt:${event.id}`).catch(() => null)) return new Response('ok (duplicate)', { status: 200 });

    try {
        switch (event.type) {
            case 'checkout.session.completed':
            case 'checkout.session.async_payment_succeeded': {
                const s = event.data.object as Stripe.Checkout.Session;
                if (s.metadata?.src === 'pdfcanada-packs') await processPaidSession(s.id);
                break;
            }
            case 'invoice.paid': {
                const inv = event.data.object as Stripe.Invoice;
                if (inv.billing_reason === 'subscription_cycle' && inv.amount_paid > 0) await monthlyReceipt(inv);
                break;
            }
            case 'charge.refunded': {
                const ch = event.data.object as Stripe.Charge;
                const pi = typeof ch.payment_intent === 'string' ? ch.payment_intent : ch.payment_intent?.id;
                if (pi && ch.refunded) await kvSet(`revoked:${pi}`, '1', 400 * 86400).catch(() => undefined);
                break;
            }
            default:
                break;
        }
    } catch (e) {
        console.error('[packs] webhook', event.type, e);
        return new Response('handler error', { status: 500 }); // Stripe retries
    }
    await kvSet(`evt:${event.id}`, '1', 7 * 86400).catch(() => undefined);
    return new Response('ok', { status: 200 });
}

/** Our own bilingual note with every monthly charge, carrying the one-click cancel link. */
async function monthlyReceipt(inv: Stripe.Invoice) {
    if (!emailConfigured() || !inv.customer_email) return;
    const subId = inv.parent?.subscription_details?.subscription;
    if (!subId) return;
    const sub = await stripe().subscriptions.retrieve(typeof subId === 'string' ? subId : subId.id);
    const plan = sub.metadata?.plan;
    if (!isPlanId(plan) || sub.metadata?.src !== 'pdfcanada-packs') return;
    const eh = sub.metadata.eh || emailHash(inv.customer_email);
    const lang = sub.metadata.lang === 'fr' ? 'fr' : 'en';
    const cancel = (l: 'en' | 'fr') => manageUrl(l, manageCap(eh));
    const until = Math.max(...sub.items.data.map((i) => i.current_period_end || 0));
    const line = (l: 'en' | 'fr') => l === 'fr'
        ? `Paiement mensuel reçu : ${money(inv.amount_paid, 'fr')} pour ${PLANS[plan].name.fr}. Accès jusqu'au ${fmtDate(until, 'fr')}. Annuler en un clic : ${cancel('fr')}. Remboursement du dernier prélèvement sur demande dans les 14 jours.`
        : `Monthly payment received: ${money(inv.amount_paid, 'en')} for ${PLANS[plan].name.en}. Access until ${fmtDate(until, 'en')}. Cancel in one click: ${cancel('en')}. Latest charge refunded on request within 14 days.`;
    const first = line(lang); const second = line(lang === 'en' ? 'fr' : 'en');
    await sendEmail({
        to: inv.customer_email,
        subject: lang === 'fr' ? 'Paiement mensuel reçu / Monthly payment received' : 'Monthly payment received / Paiement mensuel reçu',
        text: `${first}\n\n----\n\n${second}`,
        html: `<p>${first}</p><hr><p>${second}</p>`,
        idempotencyKey: `monthly-${inv.id}`,
    });
}
