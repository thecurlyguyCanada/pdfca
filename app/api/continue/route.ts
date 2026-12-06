import { planForScope, PRODUCTS, type ProductId } from '@/lib/packs/catalog';
import { buyerState, createCheckout, createContinuationCheckout, issueTokens, monthlyEnabled } from '@/lib/packs/stripe.server';
import { readCap } from '@/lib/packs/links.server';
import { rateLimit, clientIp } from '@/lib/packs/kv.server';
import { examPath, landlordPath } from '@/lib/packs/routes';
import { bad, json, readBody, sameOrigin, verifiedTokens } from '@/lib/packs/http.server';
import type { Scope } from '@/lib/packs/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * From the day-75/85 reminder: one click opens a Stripe Checkout for either the one-time +60-day extension or the
 * monthly plan (which starts only when current access ends). Nothing is charged unless the buyer completes it.
 */
export async function GET(req: Request) {
    const url = new URL(req.url);
    const cap = readCap(url.searchParams.get('c'), 'remind');
    const kind = url.searchParams.get('kind');
    if (!cap || (kind !== 'monthly' && kind !== 'extension')) return new Response('This link has expired. Open your restore link to see your options.', { status: 400 });
    if (!(await rateLimit('continue', clientIp(req), 20, 3600))) return new Response('Too many requests', { status: 429 });
    const back = cap.scope === 'landlord' ? `/${cap.lang}/${landlordPath(cap.lang)}` : `/${cap.lang}/${examPath(cap.lang, cap.scope.slice(5) as never)}`;
    if (kind === 'extension') {
        if (!cap.scope.startsWith('exam:')) return new Response('No extension for this product', { status: 400 });
        const product = `ext:${cap.scope.slice(5)}` as ProductId;
        if (!PRODUCTS[product]) return new Response('Unknown product', { status: 400 });
        return Response.redirect(await createCheckout({ product, monthly: false, lang: cap.lang, cancelPath: back, email: cap.email }), 303);
    }
    const plan = planForScope(cap.scope);
    if (!plan || !monthlyEnabled()) return new Response('Monthly plans are not available', { status: 400 });
    const state = await buyerState(cap.eh);
    const exp = issueTokens(cap.eh, state.purchases).entitlements.find((e) => e.scope === cap.scope)?.exp ?? Math.floor(Date.now() / 1000);
    return Response.redirect(await createContinuationCheckout({ plan, eh: cap.eh, email: cap.email, lang: cap.lang, currentExp: exp, cancelPath: back }), 303);
}

/**
 * The in-app day-75/85 banner: same two choices, authorised by the token for that scope on this device.
 * Returns a Checkout URL; nothing is charged unless the buyer completes it.
 */
export async function POST(req: Request) {
    if (!sameOrigin(req)) return bad('origin', 403);
    if (!(await rateLimit('continue', clientIp(req), 20, 3600))) return bad('rate-limited', 429);
    const body = await readBody<{ kind?: string; scope?: Scope; tokens?: string[]; lang?: string }>(req, 64_000);
    const lang = body?.lang === 'fr' ? 'fr' : 'en';
    const tok = verifiedTokens(body?.tokens, 30 * 86400).find((t) => t.scope === body?.scope);
    if (!tok) return bad('unauthorized', 401);
    const back = tok.scope === 'landlord' ? `/${lang}/${landlordPath(lang)}` : `/${lang}/${examPath(lang, tok.scope.slice(5) as never, 'app')}`;
    try {
        if (body?.kind === 'extension') {
            const product = `ext:${tok.scope.slice(5)}` as ProductId;
            if (!tok.scope.startsWith('exam:') || !PRODUCTS[product]) return bad('product');
            return json({ url: await createCheckout({ product, monthly: false, lang, cancelPath: back }) });
        }
        if (body?.kind === 'monthly') {
            const plan = planForScope(tok.scope);
            if (!plan || !monthlyEnabled()) return bad('unavailable', 400);
            return json({ url: await createContinuationCheckout({ plan, eh: tok.eh, lang, currentExp: tok.exp, cancelPath: back }) });
        }
        return bad('kind');
    } catch (e) {
        console.error('[packs] continue', e);
        return bad('checkout-failed', 502);
    }
}
