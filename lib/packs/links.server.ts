/** Sealed, expiring capabilities carried in emailed links (the email address never appears in a URL). */
import 'server-only';
import { seal, unseal } from './crypto.server';
import type { Scope } from './catalog';
import type { Lang } from './routes';

const DAY = 86400;
const now = () => Math.floor(Date.now() / 1000);

export type Capability =
    | { k: 'restore'; eh: string; exp: number }
    /** Manage monthly plans (cancel / portal / refund) without logging in. */
    | { k: 'manage'; eh: string; exp: number }
    /** Expiry reminder: continue monthly or extend, and unsubscribe from reminders. */
    | { k: 'remind'; eh: string; email: string; scope: Scope; lang: Lang; exp: number };

export const restoreCap = (eh: string) => seal({ k: 'restore', eh, exp: now() + 400 * DAY } satisfies Capability);
export const manageCap = (eh: string) => seal({ k: 'manage', eh, exp: now() + 400 * DAY } satisfies Capability);
export const remindCap = (eh: string, email: string, scope: Scope, lang: Lang) => seal({ k: 'remind', eh, email, scope, lang, exp: now() + 30 * DAY } satisfies Capability);

export function readCap<K extends Capability['k']>(blob: string | null | undefined, kind: K): Extract<Capability, { k: K }> | null {
    if (!blob || blob.length > 2000) return null;
    const c = unseal<Capability>(blob);
    if (!c || c.k !== kind || typeof c.exp !== 'number' || c.exp < now()) return null;
    return c as Extract<Capability, { k: K }>;
}
