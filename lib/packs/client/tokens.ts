'use client';
/**
 * Entitlement tokens on this device. No account: a token is a signed "this browser may use <scope> until <exp>".
 * Stored in localStorage; refreshed from Stripe through /api/entitlement/refresh (renewals, extensions, refunds).
 */
import type { Scope } from '@/lib/packs/catalog';

export interface StoredToken { scope: Scope; exp: number; token: string }

const KEY = 'pdfca.packs.tokens.v1';
const MANAGE = 'pdfca.packs.manage.v1';
const REFRESHED = 'pdfca.packs.refreshed.v1';
const now = () => Math.floor(Date.now() / 1000);

function read(): StoredToken[] {
    if (typeof window === 'undefined') return [];
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

/** All stored tokens, including recently expired ones (a refresh can renew those). */
export const allTokens = read;

/** Keep the latest-expiring token per scope. */
export function saveTokens(list: StoredToken[] | undefined | null) {
    if (!list?.length) return;
    const by = new Map<string, StoredToken>();
    for (const t of [...read(), ...list]) {
        if (!t?.token || !t.scope) continue;
        const cur = by.get(t.scope);
        if (!cur || t.exp >= cur.exp) by.set(t.scope, t);
    }
    localStorage.setItem(KEY, JSON.stringify([...by.values()]));
    window.dispatchEvent(new Event('pdfca-tokens'));
}

export const tokenFor = (scope: Scope): StoredToken | null => read().find((t) => t.scope === scope && t.exp > now()) || null;
export const expiredTokenFor = (scope: Scope): StoredToken | null => read().find((t) => t.scope === scope) || null;

export function forgetTokens() {
    localStorage.removeItem(KEY);
    localStorage.removeItem(MANAGE);
    window.dispatchEvent(new Event('pdfca-tokens'));
}

export const saveManage = (c: string | null | undefined) => { if (c) localStorage.setItem(MANAGE, c); };
export const manageCap = () => (typeof window === 'undefined' ? null : localStorage.getItem(MANAGE));

/**
 * Ask the server for fresh tokens at most once every 12 hours, or right away when a token has expired
 * (a monthly renewal or an extension may have moved the date).
 */
export async function refreshTokens(force = false): Promise<StoredToken[]> {
    const list = read();
    if (!list.length) return [];
    const last = Number(localStorage.getItem(REFRESHED) || 0);
    const anyExpired = list.some((t) => t.exp <= now());
    if (!force && !anyExpired && Date.now() - last < 12 * 3600_000) return list;
    try {
        const r = await fetch('/api/entitlement/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tokens: list.map((t) => t.token) }) });
        localStorage.setItem(REFRESHED, String(Date.now()));
        if (!r.ok) return list;
        const j = (await r.json()) as { tokens: StoredToken[] };
        // The server's list is the truth for this buyer: a refunded scope disappears.
        const fresh = new Map(j.tokens.map((t) => [t.scope, t]));
        const keep = list.filter((t) => !fresh.has(t.scope) && t.exp > now());
        localStorage.setItem(KEY, JSON.stringify([...keep, ...fresh.values()]));
        window.dispatchEvent(new Event('pdfca-tokens'));
        return read();
    } catch {
        return list;
    }
}

// ---------- Resume after checkout ----------
// A wizard (Pack B/C) remembers where the buyer was, so the success page can send them straight back to their
// document. Only a same-site path is stored; it expires after 3 hours.
const RESUME = 'pdfca.packs.resume.v1';
export function setResume(path: string) {
    try { if (/^\/(en|fr)\/[a-z0-9/-]+$/.test(path)) localStorage.setItem(RESUME, JSON.stringify({ path, at: Date.now() })); } catch { /* storage off */ }
}
export function takeResume(): string | null {
    try {
        const v = JSON.parse(localStorage.getItem(RESUME) || 'null') as { path: string; at: number } | null;
        localStorage.removeItem(RESUME);
        return v && Date.now() - v.at < 3 * 3600_000 && /^\/(en|fr)\/[a-z0-9/-]+$/.test(v.path) ? v.path : null;
    } catch { return null; }
}
