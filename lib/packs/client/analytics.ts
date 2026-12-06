'use client';
/**
 * GA4 + Google Ads events for pack pages. Silent unless NEXT_PUBLIC_GA4_ID / NEXT_PUBLIC_GADS_ID are set
 * (components/packs/PackAnalytics.tsx loads the tag). Never sends question content, answers or emails.
 */
type Gtag = (...args: unknown[]) => void;
const gtag = (): Gtag | null => (typeof window !== 'undefined' && typeof (window as unknown as { gtag?: Gtag }).gtag === 'function' ? (window as unknown as { gtag: Gtag }).gtag : null);

export function track(event: 'diagnostic_started' | 'diagnostic_completed' | 'begin_checkout' | 'purchase' | 'sample_answered' | 'mock_completed' | 'passed_clicked' | 'pack_download', params: Record<string, string | number | boolean | undefined> = {}) {
    gtag()?.('event', event, params);
}

/** Purchase: GA4 purchase event plus the Google Ads conversion, with value and currency. */
export function trackPurchase(o: { transactionId: string; valueCents: number; item: string }) {
    const g = gtag();
    if (!g) return;
    const value = o.valueCents / 100;
    g('event', 'purchase', { transaction_id: o.transactionId, value, currency: 'CAD', items: [{ item_id: o.item, price: value, quantity: 1 }] });
    const ads = process.env.NEXT_PUBLIC_GADS_ID;
    const label = process.env.NEXT_PUBLIC_GADS_PURCHASE_LABEL;
    if (ads && label) g('event', 'conversion', { send_to: `${ads}/${label}`, value, currency: 'CAD', transaction_id: o.transactionId });
}
