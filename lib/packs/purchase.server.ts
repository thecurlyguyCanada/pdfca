/** Shared purchase handling for the webhook and the success page (whichever runs first does the work once). */
import 'server-only';
import { PRODUCTS, PLANS, type Scope } from './catalog';
import { buyerState, issueTokens, tagSession, liveSubscriptions, stripe } from './stripe.server';
import { emailConfigured, purchaseEmail, sendEmail, manageUrl } from './email.server';
import { manageCap, restoreCap } from './links.server';
import type { Purchase } from './entitlements';

export async function processPaidSession(sessionId: string) {
    const tagged = await tagSession(sessionId);
    if (!tagged) return null;
    // Search is eventually consistent: merge what this session just created.
    const state = await buyerState(tagged.eh);
    const byId = new Map<string, Purchase>();
    for (const p of [...state.purchases, ...tagged.purchases]) byId.set(p.id, p);
    const { tokens, entitlements } = issueTokens(tagged.eh, [...byId.values()]);

    const granted: Scope[] = tagged.product ? PRODUCTS[tagged.product].grants : tagged.plan ? PLANS[tagged.plan].grants : [];
    const accessEnds = Math.max(0, ...entitlements.filter((e) => granted.includes(e.scope)).map((e) => e.exp)) || null;
    const sub = tagged.subscriptionId ? await stripe().subscriptions.retrieve(tagged.subscriptionId) : null;

    if (sub) {
        // Every monthly receipt carries the one-click cancel link (customer-level invoice footer).
        const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
        const footer = tagged.lang === 'fr'
            ? `Annuler en un clic, sans connexion : ${manageUrl('fr', manageCap(tagged.eh))}`
            : `Cancel in one click, no login: ${manageUrl('en', manageCap(tagged.eh))}`;
        await stripe().customers.update(customerId, { invoice_settings: { footer: footer.slice(0, 5000) } }).catch(() => undefined);
    }

    if (!tagged.emailed && emailConfigured()) {
        const msg = purchaseEmail({
            lang: tagged.lang,
            product: tagged.product,
            plan: tagged.plan,
            accessEnds,
            firstCharge: sub?.status === 'trialing' ? sub.trial_end : null,
            restoreSealed: restoreCap(tagged.eh),
            cancelSealed: sub ? manageCap(tagged.eh) : null,
            startScope: granted[0] ?? null,
        });
        const ok = await sendEmail({ to: tagged.email, ...msg, idempotencyKey: `purchase-${sessionId}` });
        if (ok) await tagged.markEmailed().catch(() => undefined);
    }

    return {
        tokens,
        lang: tagged.lang,
        product: tagged.product,
        plan: tagged.plan,
        accessEnds,
        firstCharge: sub?.status === 'trialing' ? sub.trial_end : null,
        email: maskEmail(tagged.email),
        valueCents: (tagged.product ? PRODUCTS[tagged.product].priceCents : 0),
        liveSubscriptions: liveSubscriptions(state.subscriptions).length + (sub && !state.subscriptions.some((s) => s.id === sub.id) ? 1 : 0),
    };
}

export function maskEmail(email: string): string {
    const [u, d] = email.split('@');
    if (!d) return '***';
    return `${u.slice(0, 2)}${'*'.repeat(Math.max(1, u.length - 2))}@${d}`;
}
