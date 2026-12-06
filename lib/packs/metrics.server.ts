/**
 * Billing health for the opt-in monthly plans: opt_in_rate, month_2_retention, refund_rate, chargeback_rate.
 * Thresholds from the build brief: chargebacks > 0.5% or refunds > 5% mean simplify the reminders or lower the price.
 */
import 'server-only';
import { stripe } from './stripe.server';

export interface Metrics { days: number; paidCheckouts: number; optIns: number; optInRate: number | null; month2Eligible: number; month2Retained: number; month2Retention: number | null; payments: number; refunds: number; refundRate: number | null; disputes: number; chargebackRate: number | null; warnings: string[] }

export const THRESHOLDS = { chargebackRate: 0.005, refundRate: 0.05 };

export async function computeMetrics(days = 30): Promise<Metrics> {
    const since = Math.floor(Date.now() / 1000) - days * 86400;
    const s = stripe();
    const sessions = await s.checkout.sessions.list({ created: { gte: since }, status: 'complete', limit: 100 }).autoPagingToArray({ limit: 5000 });
    const ours = sessions.filter((x) => x.metadata?.src === 'pdfcanada-packs' && x.metadata?.continuation !== '1' && x.metadata?.product);
    const optIns = ours.filter((x) => x.mode === 'subscription').length;

    const pis = await s.paymentIntents.search({ query: `metadata['src']:'pdfcanada-packs' AND created>${since}`, limit: 100, expand: ['data.latest_charge'] }).autoPagingToArray({ limit: 5000 });
    const paid = pis.filter((p) => p.status === 'succeeded');
    const refunds = paid.filter((p) => p.latest_charge && typeof p.latest_charge !== 'string' && p.latest_charge.amount_refunded > 0).length;
    const ourPis = new Set(paid.map((p) => p.id));
    const disputes = (await s.disputes.list({ created: { gte: since }, limit: 100 }).autoPagingToArray({ limit: 2000 }))
        .filter((d) => { const pi = typeof d.payment_intent === 'string' ? d.payment_intent : d.payment_intent?.id; return !!pi && ourPis.has(pi); }).length;

    // Month-2 retention: plans whose first monthly charge was 35+ days ago that paid a second monthly charge.
    const subs = await s.subscriptions.search({ query: `metadata['src']:'pdfcanada-packs'`, limit: 100 }).autoPagingToArray({ limit: 2000 });
    const eligible = subs.filter((x) => x.trial_end && x.trial_end < Date.now() / 1000 - 35 * 86400);
    let retained = 0;
    for (const sub of eligible.slice(0, 200)) {
        const inv = await s.invoices.list({ subscription: sub.id, status: 'paid', limit: 10 });
        if (inv.data.filter((i) => i.billing_reason === 'subscription_cycle' && i.amount_paid > 0).length >= 2) retained++;
    }

    const rate = (a: number, b: number) => (b ? a / b : null);
    const m: Metrics = {
        days, paidCheckouts: ours.length, optIns, optInRate: rate(optIns, ours.length),
        month2Eligible: eligible.length, month2Retained: retained, month2Retention: rate(retained, Math.min(eligible.length, 200)),
        payments: paid.length, refunds, refundRate: rate(refunds, paid.length), disputes, chargebackRate: rate(disputes, paid.length), warnings: [],
    };
    if (m.chargebackRate !== null && m.chargebackRate > THRESHOLDS.chargebackRate) m.warnings.push(`Chargeback rate ${(m.chargebackRate * 100).toFixed(2)}% is above 0.5%: simplify the reminders or lower the monthly price.`);
    if (m.refundRate !== null && m.refundRate > THRESHOLDS.refundRate) m.warnings.push(`Refund rate ${(m.refundRate * 100).toFixed(1)}% is above 5%: simplify the reminders or lower the price.`);
    return m;
}

export const metricsLines = (m: Metrics) => [
    `Paid checkouts (${m.days} d): ${m.paidCheckouts}; monthly opt-ins: ${m.optIns} (opt_in_rate ${pct(m.optInRate)})`,
    `month_2_retention: ${pct(m.month2Retention)} (${m.month2Retained}/${m.month2Eligible})`,
    `refund_rate: ${pct(m.refundRate)} (${m.refunds}/${m.payments})`,
    `chargeback_rate: ${pct(m.chargebackRate)} (${m.disputes}/${m.payments})`,
    ...m.warnings.map((w) => `WARNING: ${w}`),
];
const pct = (x: number | null) => (x === null ? 'n/a' : `${(x * 100).toFixed(1)}%`);
