import { bearer } from '@/lib/packs/crypto.server';
import { kvConfigured, kvGet, kvSet, rateLimit, touchActivity } from '@/lib/packs/kv.server';
import { bad, json } from '@/lib/packs/http.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX = 400_000;

/**
 * Cross-device progress sync. Stores one opaque JSON blob per anonymous progress ID (a keyed hash of the buyer and
 * scope, never the email or the token). The client merges before it writes.
 */
export async function GET(req: Request) {
    const tok = bearer(req);
    if (!tok) return bad('unauthorized', 401);
    if (!kvConfigured() && process.env.NODE_ENV === 'production') return json({ blob: null, sync: false });
    if (!(await rateLimit('progress-get', tok.sid, 120, 3600))) return bad('rate-limited', 429);
    await touchActivity(tok.sid);
    const blob = await kvGet(`progress:${tok.sid}`);
    return json({ blob: blob ? JSON.parse(blob) : null, sync: true });
}

export async function PUT(req: Request) {
    const tok = bearer(req);
    if (!tok) return bad('unauthorized', 401);
    if (!kvConfigured() && process.env.NODE_ENV === 'production') return json({ ok: false, sync: false });
    if (!(await rateLimit('progress-put', tok.sid, 240, 3600))) return bad('rate-limited', 429);
    const text = await req.text();
    if (text.length > MAX) return bad('too-large', 413);
    try { JSON.parse(text); } catch { return bad('json'); }
    await kvSet(`progress:${tok.sid}`, text, 400 * 86400);
    await touchActivity(tok.sid);
    return json({ ok: true, sync: true });
}
