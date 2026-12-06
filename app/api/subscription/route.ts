import { PLANS, type Scope } from '@/lib/packs/catalog';
import { buyerState, cancelAtPeriodEnd, refundLatestMonthly, resumeSubscription, stripe, stripeConfigured } from '@/lib/packs/stripe.server';
import { readCap } from '@/lib/packs/links.server';
import { rateLimit } from '@/lib/packs/kv.server';
import { pagePath, SITE_URL } from '@/lib/packs/routes';
import { bad, json, readBody, sameOrigin, verifiedTokens } from '@/lib/packs/http.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Action = 'list' | 'cancel' | 'resume' | 'refund-latest' | 'portal' | 'passed';

/**
 * Manage monthly plans without an account. Authorised by the emailed manage link (`c`) or by the buyer's entitlement
 * tokens on this device. A plan is only ever touched if its email hash matches.
 */
export async function POST(req: Request) {
    if (!sameOrigin(req)) return bad('origin', 403);
    if (!stripeConfigured()) return bad('unavailable', 503);
    const body = await readBody<{ action?: Action; c?: string; tokens?: string[]; subId?: string; scope?: Scope; lang?: string }>(req, 64_000);
    if (!body?.action) return bad('action');
    const lang = body.lang === 'fr' ? 'fr' : 'en';
    const ehs = new Set<string>();
    const cap = readCap(body.c, 'manage');
    if (cap) ehs.add(cap.eh);
    for (const t of verifiedTokens(body.tokens, 120 * 86400)) ehs.add(t.eh);
    if (!ehs.size) return bad('unauthorized', 401);
    for (const eh of ehs) if (!(await rateLimit('manage', eh, 60, 3600))) return bad('rate-limited', 429);

    const states = await Promise.all([...ehs].map((eh) => buyerState(eh)));
    const subs = states.flatMap((s) => s.subscriptions);
    const owned = (id?: string) => (id ? subs.find((s) => s.id === id) : undefined);

    switch (body.action) {
        case 'list':
            return json({ subscriptions: subs.map((s) => ({ ...s, name: PLANS[s.plan].name[lang] })) });
        case 'cancel': {
            const s = owned(body.subId);
            if (!s) return bad('not-found', 404);
            await cancelAtPeriodEnd(s.id, 'customer');
            return json({ ok: true });
        }
        case 'resume': {
            const s = owned(body.subId);
            if (!s) return bad('not-found', 404);
            await resumeSubscription(s.id);
            return json({ ok: true });
        }
        case 'passed': {
            // "Passed my exam": cancel every plan that covers this exam; access stays until the paid period ends.
            const scope = body.scope;
            const hit = subs.filter((s) => scope && PLANS[s.plan].grants.includes(scope) && s.status !== 'canceled' && !s.cancelAtPeriodEnd);
            for (const s of hit) await cancelAtPeriodEnd(s.id, 'passed');
            return json({ ok: true, cancelled: hit.length, reviewUrl: process.env.NEXT_PUBLIC_PACKS_REVIEW_URL || null });
        }
        case 'refund-latest': {
            const s = owned(body.subId);
            if (!s) return bad('not-found', 404);
            const r = await refundLatestMonthly(s.id, 14);
            return json({ result: r });
        }
        case 'portal': {
            const s = owned(body.subId) ?? subs[0];
            if (!s) return bad('not-found', 404);
            const sub = await stripe().subscriptions.retrieve(s.id);
            const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
            const portal = await stripe().billingPortal.sessions.create({
                customer,
                locale: lang === 'fr' ? 'fr-CA' : 'en',
                return_url: `${SITE_URL}/${lang}/${pagePath(lang, 'manage')}`,
                ...(process.env.STRIPE_PORTAL_CONFIGURATION ? { configuration: process.env.STRIPE_PORTAL_CONFIGURATION } : {}),
            });
            return json({ url: portal.url });
        }
        default:
            return bad('action');
    }
}
