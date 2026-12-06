import { bearer } from '@/lib/packs/crypto.server';
import { BANK_CHUNK, diagnosticItems, isExamId, servableBank, launchStatus } from '@/lib/packs/bank.server';
import { kvGet, rateLimit, touchActivity, clientIp } from '@/lib/packs/kv.server';
import { bad, json } from '@/lib/packs/http.server';
import { createHash } from 'node:crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Question bank, for token holders only, in chunks, rate-limited per buyer. `?set=diagnostic` is the free 25-question
 * diagnostic and needs no token.
 */
export async function GET(req: Request, { params }: { params: Promise<{ exam: string }> }) {
    const { exam } = await params;
    if (!isExamId(exam)) return bad('exam', 404);
    const url = new URL(req.url);

    if (url.searchParams.get('set') === 'diagnostic') {
        if (!(await rateLimit('diag', clientIp(req), 60, 3600))) return bad('rate-limited', 429);
        const items = diagnosticItems(exam);
        const status = launchStatus(exam);
        return json({ exam, items, drafts: status.drafts }, 200, { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' });
    }

    const tok = bearer(req);
    if (!tok || tok.scope !== `exam:${exam}`) return bad('unauthorized', 401);
    // A refund revokes the tokens issued from that purchase.
    if (tok.pis.length) {
        const revoked = await Promise.all(tok.pis.map((p) => kvGet(`revoked:${p}`).catch(() => null)));
        if (revoked.every(Boolean)) return bad('revoked', 401);
    }
    if (!(await rateLimit('bank', tok.sid, 40, 3600))) return bad('rate-limited', 429);
    await touchActivity(tok.sid);

    const bank = servableBank(exam);
    const version = createHash('sha1').update(bank.items.map((i) => `${i.id}:${i.version}:${i.review.status}`).join('|')).digest('hex').slice(0, 12);
    const parts = Math.max(1, Math.ceil(bank.items.length / BANK_CHUNK));
    const part = Math.min(parts - 1, Math.max(0, Number(url.searchParams.get('part') || 0) | 0));
    return json({
        exam, version, part, parts, total: bank.items.length,
        items: bank.items.slice(part * BANK_CHUNK, (part + 1) * BANK_CHUNK),
        cases: part === 0 ? bank.cases : [],
        drafts: launchStatus(exam).drafts,
    });
}
