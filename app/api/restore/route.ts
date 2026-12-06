import { emailHash } from '@/lib/packs/crypto.server';
import { buyerState, issueTokens, stripeConfigured } from '@/lib/packs/stripe.server';
import { restoreEmail, sendEmail } from '@/lib/packs/email.server';
import { readCap, restoreCap, manageCap } from '@/lib/packs/links.server';
import { rateLimit, clientIp } from '@/lib/packs/kv.server';
import { bad, json, readBody, sameOrigin } from '@/lib/packs/http.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Ask for a magic link. Always answers the same way, so it can't be used to find out who bought what. */
export async function POST(req: Request) {
    if (!sameOrigin(req)) return bad('origin', 403);
    if (!stripeConfigured()) return bad('unavailable', 503);
    const body = await readBody<{ email?: string; lang?: string }>(req);
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(email)) return bad('email');
    const lang = body?.lang === 'fr' ? 'fr' : 'en';
    const eh = emailHash(email);
    if (!(await rateLimit('restore-ip', clientIp(req), 8, 3600)) || !(await rateLimit('restore-email', eh, 3, 3600))) return bad('rate-limited', 429);
    try {
        const state = await buyerState(eh);
        if (state.purchases.length) {
            const msg = restoreEmail(lang, restoreCap(eh));
            await sendEmail({ to: email, ...msg, idempotencyKey: `restore-${eh}-${Math.floor(Date.now() / 3_600_000)}` });
        }
    } catch (e) {
        console.error('[packs] restore', e);
    }
    return json({ ok: true });
}

/** Open a magic link: returns fresh tokens for everything this buyer holds, plus a manage capability. */
export async function GET(req: Request) {
    const t = new URL(req.url).searchParams.get('t');
    const cap = readCap(t, 'restore');
    if (!cap) return bad('link', 400);
    if (!(await rateLimit('restore-open', cap.eh, 30, 3600))) return bad('rate-limited', 429);
    const state = await buyerState(cap.eh);
    const { tokens } = issueTokens(cap.eh, state.purchases);
    return json({ tokens, manage: state.subscriptions.length ? manageCap(cap.eh) : null });
}
