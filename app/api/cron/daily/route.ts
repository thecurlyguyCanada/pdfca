import type Stripe from 'stripe';
import { EXPIRY_REMINDER_DAYS_LEFT, FIRST_CHARGE_NOTICE_DAYS, INACTIVITY_CANCEL_DAYS, PLANS, isPlanId, planForScope, type Scope } from '@/lib/packs/catalog';
import { buyerState, cancelAtPeriodEnd, issueTokens, liveSubscriptions, monthlyEnabled, stripe, stripeConfigured, subscriptionEmail } from '@/lib/packs/stripe.server';
import { expiryReminderEmail, firstChargeNoticeEmail, inactivityCancelledEmail, inactivityWarningEmail, ownerReportEmail, scopeUrl, sendEmail } from '@/lib/packs/email.server';
import { manageCap, remindCap } from '@/lib/packs/links.server';
import { progressId } from '@/lib/packs/crypto.server';
import { kvConfigured, kvDel, kvGet, kvSet, lastActivity } from '@/lib/packs/kv.server';
import { computeMetrics, metricsLines } from '@/lib/packs/metrics.server';
import { SITE_URL } from '@/lib/packs/routes';
import { json } from '@/lib/packs/http.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const DAY = 86400;
const now = () => Math.floor(Date.now() / 1000);

/**
 * Daily job (Vercel Cron, vercel.json). Every step is idempotent (KV markers + Stripe metadata), so a re-run on the
 * same day sends nothing twice.
 *  1. Day-75/85 "access ends soon" reminders for buyers without a monthly plan (nothing is charged unless they act).
 *  2. 7-day notice before a monthly plan's first charge, with a one-click cancel link.
 *  3. Inactivity: warn after 30 days without use; cancel 7 days later if still unused (no charge for unused plans).
 *  4. Mondays: billing-health report to the owner.
 */
export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('unauthorized', { status: 401 });
    if (!stripeConfigured()) return json({ skipped: 'stripe not configured' });
    const report: Record<string, unknown> = {};
    const step = async (name: string, fn: () => Promise<unknown>) => {
        try { report[name] = await fn(); } catch (e) { console.error(`[packs cron] ${name}`, e); report[name] = { error: String(e) }; }
    };
    await step('expiryReminders', expiryReminders);
    if (monthlyEnabled()) {
        await step('firstChargeNotices', firstChargeNotices);
        if (kvConfigured()) await step('inactivity', inactivity);
    }
    if (new Date().getUTCDay() === 1 || new URL(req.url).searchParams.get('metrics') === '1') await step('metrics', ownerReport);
    return json(report);
}

async function expiryReminders() {
    const since = now() - 200 * DAY;
    const pis = await stripe().paymentIntents.search({ query: `metadata['src']:'pdfcanada-packs' AND status:'succeeded' AND created>${since}`, limit: 100, expand: ['data.latest_charge'] }).autoPagingToArray({ limit: 5000 });
    const buyers = new Map<string, { email: string; lang: 'en' | 'fr' }>();
    for (const pi of pis) {
        const eh = pi.metadata?.eh;
        const ch = pi.latest_charge && typeof pi.latest_charge !== 'string' ? pi.latest_charge : null;
        const email = ch?.billing_details?.email || pi.receipt_email;
        if (eh && email) buyers.set(eh, { email, lang: pi.metadata?.lang === 'fr' ? 'fr' : 'en' });
    }
    let sent = 0;
    for (const [eh, b] of buyers) {
        if (await kvGet(`noremind:${eh}`)) continue;
        const state = await buyerState(eh);
        const covered = new Set<Scope>(liveSubscriptions(state.subscriptions).flatMap((s) => PLANS[s.plan].grants));
        for (const e of issueTokens(eh, state.purchases).entitlements) {
            if (covered.has(e.scope) || e.scope.startsWith('letters:')) continue;
            const daysLeft = Math.ceil((e.exp - now()) / DAY);
            if (!EXPIRY_REMINDER_DAYS_LEFT.includes(daysLeft)) continue;
            const key = `remind:${eh}:${e.scope}:${e.exp}:${daysLeft}`;
            if (await kvGet(key)) continue;
            const cap = encodeURIComponent(remindCap(eh, b.email, e.scope, b.lang));
            const plan = planForScope(e.scope);
            const msg = expiryReminderEmail({
                lang: b.lang, scope: e.scope, exp: e.exp, daysLeft,
                extendUrl: e.scope.startsWith('exam:') ? `${SITE_URL}/api/continue?kind=extension&c=${cap}` : null,
                monthlyUrl: plan && monthlyEnabled() ? `${SITE_URL}/api/continue?kind=monthly&c=${cap}` : null,
                monthlyCents: plan ? PLANS[plan].priceCents : null,
                unsubscribeUrl: `${SITE_URL}/api/reminders/unsubscribe?c=${cap}`,
            });
            if (await sendEmail({ to: b.email, ...msg, idempotencyKey: key })) { await kvSet(key, '1', 60 * DAY); sent++; }
        }
    }
    return { buyers: buyers.size, sent };
}

const ourSubs = (status: 'trialing' | 'active') => stripe().subscriptions.search({ query: `status:'${status}' AND metadata['src']:'pdfcanada-packs'`, limit: 100 }).autoPagingToArray({ limit: 5000 });
const langOf = (sub: Stripe.Subscription): 'en' | 'fr' => (sub.metadata?.lang === 'fr' ? 'fr' : 'en');

async function firstChargeNotices() {
    let sent = 0;
    for (const sub of await ourSubs('trialing')) {
        const plan = sub.metadata?.plan;
        if (!isPlanId(plan) || !sub.trial_end || sub.cancel_at_period_end) continue;
        const left = sub.trial_end - now();
        if (left > (FIRST_CHARGE_NOTICE_DAYS + 1) * DAY || left <= 0) continue;
        if (sub.metadata?.notice7 === String(sub.trial_end)) continue;
        const email = await subscriptionEmail(sub);
        const eh = sub.metadata?.eh;
        if (!email || !eh) continue;
        const msg = firstChargeNoticeEmail({ lang: langOf(sub), plan, chargeOn: sub.trial_end, cancelSealed: manageCap(eh) });
        if (await sendEmail({ to: email, ...msg, idempotencyKey: `notice7-${sub.id}-${sub.trial_end}` })) {
            await stripe().subscriptions.update(sub.id, { metadata: { ...sub.metadata, notice7: String(sub.trial_end) } });
            sent++;
        }
    }
    return { sent };
}

async function inactivity() {
    let warned = 0; let cancelled = 0;
    const subs = [...(await ourSubs('trialing')), ...(await ourSubs('active'))];
    for (const sub of subs) {
        const plan = sub.metadata?.plan; const eh = sub.metadata?.eh;
        if (!isPlanId(plan) || !eh || sub.cancel_at_period_end) continue;
        const scopes = PLANS[plan].grants;
        const seen = Math.max(sub.created, ...(await Promise.all(scopes.map((sc) => lastActivity(progressId(eh, sc))))).map((x) => x || 0));
        const idle = now() - seen;
        const warnKey = `inact-warn:${sub.id}`;
        const warnedAt = Number(await kvGet(warnKey)) || 0;
        if (warnedAt && seen > warnedAt) { await kvDel(warnKey); continue; }
        const email = await subscriptionEmail(sub);
        if (!email) continue;
        const lang = langOf(sub);
        if (!warnedAt && idle >= INACTIVITY_CANCEL_DAYS * DAY) {
            const msg = inactivityWarningEmail({ lang, plan, openUrl: scopeUrl(lang, scopes[0]), cancelSealed: manageCap(eh) });
            if (await sendEmail({ to: email, ...msg, idempotencyKey: `inact-warn-${sub.id}-${Math.floor(seen / DAY)}` })) { await kvSet(warnKey, String(now()), 90 * DAY); warned++; }
        } else if (warnedAt && now() - warnedAt >= 7 * DAY) {
            await cancelAtPeriodEnd(sub.id, 'inactivity');
            const until = sub.status === 'trialing' ? sub.trial_end || now() : Math.max(...sub.items.data.map((i) => i.current_period_end || 0));
            await sendEmail({ to: email, ...inactivityCancelledEmail({ lang, plan, accessUntil: until }), idempotencyKey: `inact-cancel-${sub.id}` });
            await kvDel(warnKey);
            cancelled++;
        }
    }
    return { checked: subs.length, warned, cancelled };
}

async function ownerReport() {
    const m = await computeMetrics(30);
    const to = process.env.PACKS_OWNER_EMAIL;
    if (to) await sendEmail({ to, ...ownerReportEmail(metricsLines(m)), idempotencyKey: `metrics-${new Date().toISOString().slice(0, 10)}` });
    return m;
}
