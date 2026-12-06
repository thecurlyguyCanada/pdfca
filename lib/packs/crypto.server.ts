/**
 * Server-only crypto for Packs: HS256 entitlement tokens (JWT), keyed email hashes and sealed restore links.
 * Uses node:crypto only; no third-party JWT library.
 */
import 'server-only';
import { createHmac, createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Scope } from './catalog';

export interface TokenPayload {
    v: 1;
    scope: Scope;
    /** Unix seconds. */
    exp: number;
    iat: number;
    /** Keyed hash of the buyer's email (never the email itself). */
    eh: string;
    /** Anonymous, stable ID for progress sync: same buyer + scope on any device. */
    sid: string;
    /** Purchases behind this token (for refund revocation). */
    pis: string[];
}

function secret(): string {
    const s = process.env.ENTITLEMENT_JWT_SECRET;
    if (!s || s.length < 32) throw new Error('ENTITLEMENT_JWT_SECRET is missing or shorter than 32 characters');
    return s;
}

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString('base64url');
const fromB64url = (s: string) => Buffer.from(s, 'base64url');

export function signToken(payload: Omit<TokenPayload, 'v' | 'iat'>, nowSec = Math.floor(Date.now() / 1000)): string {
    const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = b64url(JSON.stringify({ v: 1, iat: nowSec, ...payload }));
    const sig = createHmac('sha256', secret()).update(`${header}.${body}`).digest();
    return `${header}.${body}.${b64url(sig)}`;
}

/** Valid signature and not expired (graceSec lets a refresh accept recently expired tokens). */
export function verifyToken(token: string | null | undefined, nowSec = Math.floor(Date.now() / 1000), graceSec = 0): TokenPayload | null {
    if (!token || token.length > 4096) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [h, b, s] = parts;
    let header: { alg?: string };
    try { header = JSON.parse(fromB64url(h).toString('utf8')); } catch { return null; }
    if (header.alg !== 'HS256') return null;
    const expected = createHmac('sha256', secret()).update(`${h}.${b}`).digest();
    const got = fromB64url(s);
    if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
    let payload: TokenPayload;
    try { payload = JSON.parse(fromB64url(b).toString('utf8')); } catch { return null; }
    if (payload.v !== 1 || typeof payload.exp !== 'number' || payload.exp + graceSec <= nowSec) return null;
    return payload;
}

export function bearer(req: Request): TokenPayload | null {
    const auth = req.headers.get('authorization') || '';
    const m = auth.match(/^Bearer\s+(.+)$/i);
    return verifyToken(m?.[1]);
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Keyed hash of an email: lets Stripe metadata find a buyer's purchases without storing the email elsewhere. */
export function emailHash(email: string): string {
    return createHmac('sha256', secret()).update(`email:${normalizeEmail(email)}`).digest('hex').slice(0, 40);
}

/** Anonymous progress ID: stable for one buyer and one scope, unlinkable to the email without the secret. */
export function progressId(eh: string, scope: string): string {
    return createHmac('sha256', secret()).update(`progress:${eh}:${scope}`).digest('hex').slice(0, 32);
}

const sealKey = () => createHash('sha256').update(`${secret()}:seal`).digest();

/** AES-256-GCM sealed, URL-safe blob (used in magic restore links so the email never appears in a URL). */
export function seal(data: unknown): string {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', sealKey(), iv);
    const enc = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
    return b64url(Buffer.concat([iv, c.getAuthTag(), enc]));
}

export function unseal<T>(blob: string): T | null {
    try {
        const raw = fromB64url(blob);
        if (raw.length < 29) return null;
        const d = createDecipheriv('aes-256-gcm', sealKey(), raw.subarray(0, 12));
        d.setAuthTag(raw.subarray(12, 28));
        return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8')) as T;
    } catch {
        return null;
    }
}
