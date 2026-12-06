import { buyerState, issueTokens, stripeConfigured } from '@/lib/packs/stripe.server';
import { rateLimit } from '@/lib/packs/kv.server';
import { bad, json, readBody, verifiedTokens } from '@/lib/packs/http.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Re-issue tokens from Stripe: picks up monthly renewals, extensions and refunds. Accepts tokens up to 120 days past
 * expiry so a renewed monthly plan reaches a device without a new email.
 */
export async function POST(req: Request) {
    if (!stripeConfigured()) return bad('unavailable', 503);
    const body = await readBody<{ tokens?: string[] }>(req, 64_000);
    const toks = verifiedTokens(body?.tokens, 120 * 86400);
    const ehs = [...new Set(toks.map((t) => t.eh))];
    if (!ehs.length) return bad('unauthorized', 401);
    const out = [];
    for (const eh of ehs.slice(0, 3)) {
        if (!(await rateLimit('refresh', eh, 30, 3600))) return bad('rate-limited', 429);
        const state = await buyerState(eh);
        out.push(...issueTokens(eh, state.purchases).tokens);
    }
    return json({ tokens: out });
}
