import 'server-only';
import { verifyToken, type TokenPayload } from './crypto.server';

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });

export const bad = (error: string, status = 400) => json({ error }, status);

export async function readBody<T>(req: Request, maxBytes = 16_384): Promise<T | null> {
    const text = await req.text();
    if (text.length > maxBytes) return null;
    try { return JSON.parse(text) as T; } catch { return null; }
}

/** Tokens a client sent (array or single), verified; expired ones accepted only with graceSec. */
export function verifiedTokens(tokens: unknown, graceSec = 0): TokenPayload[] {
    const list = Array.isArray(tokens) ? tokens : typeof tokens === 'string' ? [tokens] : [];
    return list.slice(0, 20).map((t) => (typeof t === 'string' ? verifyToken(t, undefined, graceSec) : null)).filter((x): x is TokenPayload => !!x);
}

/** Same-origin check for state-changing JSON endpoints (defence in depth; tokens are bearer, not cookies). */
export function sameOrigin(req: Request): boolean {
    const origin = req.headers.get('origin');
    if (!origin) return true;
    try {
        const o = new URL(origin).host;
        const h = req.headers.get('x-forwarded-host') || req.headers.get('host');
        return o === h || /(^|\.)pdfcanada\.ca$/.test(o) || /^localhost(:\d+)?$/.test(o);
    } catch { return false; }
}
