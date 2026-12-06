/**
 * Tiny key-value store for Packs: progress sync blobs, rate limits, last-activity timestamps and revocations.
 *
 * Uses the Upstash Redis REST API (what Vercel KV / the Upstash Marketplace integration provide) through fetch, so
 * no SDK is needed. Env: KV_REST_API_URL + KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN).
 * Without them, an in-memory map is used (per server instance: fine for development, not for production).
 */
import 'server-only';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const kvConfigured = () => Boolean(URL_ && TOKEN);

const mem = new Map<string, { v: string; exp: number | null }>();
const memGet = (k: string) => {
    const e = mem.get(k);
    if (!e) return null;
    if (e.exp && e.exp < Date.now()) { mem.delete(k); return null; }
    return e.v;
};

async function cmd<T = unknown>(...args: (string | number)[]): Promise<T> {
    const res = await fetch(URL_!, {
        method: 'POST',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
        cache: 'no-store',
    });
    if (!res.ok) throw new Error(`KV ${args[0]} failed: ${res.status}`);
    const json = (await res.json()) as { result: T; error?: string };
    if (json.error) throw new Error(`KV ${args[0]}: ${json.error}`);
    return json.result;
}

export async function kvGet(key: string): Promise<string | null> {
    if (!kvConfigured()) return memGet(key);
    return cmd<string | null>('GET', key);
}

export async function kvSet(key: string, value: string, ttlSec?: number): Promise<void> {
    if (!kvConfigured()) { mem.set(key, { v: value, exp: ttlSec ? Date.now() + ttlSec * 1000 : null }); return; }
    if (ttlSec) await cmd('SET', key, value, 'EX', ttlSec);
    else await cmd('SET', key, value);
}

export async function kvDel(key: string): Promise<void> {
    if (!kvConfigured()) { mem.delete(key); return; }
    await cmd('DEL', key);
}

/** INCR with a TTL set on first use. Returns the new count. */
export async function kvIncr(key: string, ttlSec: number): Promise<number> {
    if (!kvConfigured()) {
        const cur = Number(memGet(key) || 0) + 1;
        const e = mem.get(key);
        mem.set(key, { v: String(cur), exp: e?.exp ?? Date.now() + ttlSec * 1000 });
        return cur;
    }
    const n = await cmd<number>('INCR', key);
    if (n === 1) await cmd('EXPIRE', key, ttlSec);
    return n;
}

/**
 * Fixed-window rate limit. Returns true when the call is allowed. Fails open if the store is down: a broken KV must
 * never lock paying users out of what they bought.
 */
export async function rateLimit(name: string, id: string, limit: number, windowSec: number): Promise<boolean> {
    try {
        const bucket = Math.floor(Date.now() / 1000 / windowSec);
        return (await kvIncr(`rl:${name}:${id}:${bucket}`, windowSec)) <= limit;
    } catch {
        return true;
    }
}

export function clientIp(req: Request): string {
    return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
}

/** Last time a buyer used a scope (unix seconds). Drives the 30-day inactivity auto-cancel of monthly plans. */
export async function touchActivity(sid: string): Promise<void> {
    try { await kvSet(`seen:${sid}`, String(Math.floor(Date.now() / 1000)), 400 * 86400); } catch { /* best effort */ }
}
export async function lastActivity(sid: string): Promise<number | null> {
    const v = await kvGet(`seen:${sid}`);
    return v ? Number(v) : null;
}
