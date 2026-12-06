import { bearer } from '@/lib/packs/crypto.server';
import { touchActivity, rateLimit } from '@/lib/packs/kv.server';
import { bad, json } from '@/lib/packs/http.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** "Still using it" ping from Packs B/C (Pack A pings through the bank and progress APIs). Drives inactivity auto-cancel. */
export async function POST(req: Request) {
    const tok = bearer(req);
    if (!tok) return bad('unauthorized', 401);
    if (await rateLimit('activity', tok.sid, 60, 3600)) await touchActivity(tok.sid);
    return json({ ok: true });
}
