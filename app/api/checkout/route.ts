import { PRODUCTS, isProductId, EXAM_IDS } from '@/lib/packs/catalog';
import { createCheckout, stripeConfigured } from '@/lib/packs/stripe.server';
import { launchStatus } from '@/lib/packs/bank.server';
import { rateLimit, clientIp } from '@/lib/packs/kv.server';
import { bad, json, readBody, sameOrigin } from '@/lib/packs/http.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Start a Stripe Checkout for one product. `monthly` is true only when the buyer ticked the (unticked) box. */
export async function POST(req: Request) {
    if (!sameOrigin(req)) return bad('origin', 403);
    if (!stripeConfigured()) return bad('payments-unavailable', 503);
    if (!(await rateLimit('checkout', clientIp(req), 20, 600))) return bad('rate-limited', 429);
    const body = await readBody<{ product?: string; monthly?: boolean; lang?: string; returnPath?: string; email?: string }>(req);
    if (!body || !isProductId(body.product)) return bad('product');
    const product = PRODUCTS[body.product];
    if (product.pack === 'A') {
        const exams = body.product === 'exam:all' ? EXAM_IDS : [body.product.split(':')[1] as (typeof EXAM_IDS)[number]];
        if (exams.some((e) => !launchStatus(e).ready)) return bad('not-launched', 409);
    }
    const lang = body.lang === 'fr' ? 'fr' : 'en';
    const returnPath = typeof body.returnPath === 'string' && /^\/(en|fr)\/[a-z0-9/-]*$/.test(body.returnPath) ? body.returnPath : `/${lang}`;
    const email = typeof body.email === 'string' && /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(body.email) ? body.email : undefined;
    try {
        const url = await createCheckout({ product: body.product, monthly: body.monthly === true, lang, cancelPath: returnPath, email });
        return json({ url });
    } catch (e) {
        console.error('[packs] checkout', e);
        return bad('checkout-failed', 502);
    }
}
