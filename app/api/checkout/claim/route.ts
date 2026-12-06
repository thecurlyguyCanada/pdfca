import { processPaidSession } from '@/lib/packs/purchase.server';
import { rateLimit, clientIp } from '@/lib/packs/kv.server';
import { bad, json } from '@/lib/packs/http.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Success page: turn a paid Checkout Session into entitlement tokens (and send the email if the webhook hasn't). */
export async function GET(req: Request) {
    const id = new URL(req.url).searchParams.get('session_id') || '';
    if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(id)) return bad('session');
    if (!(await rateLimit('claim', clientIp(req), 30, 600))) return bad('rate-limited', 429);
    try {
        const result = await processPaidSession(id);
        if (!result) return bad('not-paid', 402);
        return json(result);
    } catch (e) {
        console.error('[packs] claim', e);
        return bad('claim-failed', 502);
    }
}
