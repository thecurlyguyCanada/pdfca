'use client';
/**
 * Learner data, stored on this device (IndexedDB). Only the anonymous progress blob is synced, and only for
 * buyers: answers, spaced-repetition boxes and flags. No question text, no email, no document ever leaves the device.
 */
import { get, set, del } from 'idb-keyval';
import type { Attempt, Bank } from '@/lib/quiz/types';
import { mergeSrs, type SrsState } from '@/lib/quiz/srs';
import type { ExamId } from '@/lib/packs/catalog';

export interface Progress { v: 1; attempts: Attempt[]; srs: SrsState; flags: string[]; updated: number }

const empty = (): Progress => ({ v: 1, attempts: [], srs: {}, flags: [], updated: 0 });
const pkey = (exam: ExamId) => `pdfca.packs.progress.${exam}`;
const bkey = (exam: ExamId) => `pdfca.packs.bank.${exam}`;
const dkey = (exam: ExamId) => `pdfca.packs.diag.${exam}`;
const MAX_ATTEMPTS = 6000;

export async function loadProgress(exam: ExamId): Promise<Progress> {
    try { return { ...empty(), ...((await get(pkey(exam))) as Progress | undefined) }; } catch { return empty(); }
}

export async function saveProgress(exam: ExamId, p: Progress) {
    const trimmed = { ...p, attempts: p.attempts.slice(-MAX_ATTEMPTS), updated: Date.now() };
    await set(pkey(exam), trimmed);
    return trimmed;
}

/** Union of two devices' progress: every attempt once, the more advanced SRS box per item, all flags. */
export function mergeProgress(a: Progress, b: Progress | null | undefined): Progress {
    if (!b) return a;
    const seen = new Set<string>();
    const attempts = [...a.attempts, ...(b.attempts || [])].filter((x) => {
        const k = `${x.id}@${x.t}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    }).sort((x, y) => x.t - y.t);
    return { v: 1, attempts, srs: mergeSrs(a.srs, b.srs || {}), flags: [...new Set([...a.flags, ...(b.flags || [])])], updated: Math.max(a.updated, b.updated || 0) };
}

/** Free diagnostic result, kept locally so it carries into the full app after purchase. */
export interface DiagResult { attempts: Attempt[]; finished: number }
export const loadDiag = async (exam: ExamId) => ((await get(dkey(exam).toString())) as DiagResult | undefined) ?? null;
export const saveDiag = (exam: ExamId, r: DiagResult) => set(dkey(exam), r);

/** Cached bank for offline use, keyed by server version. */
export interface CachedBank extends Bank { version: string; fetched: number }
export const loadCachedBank = async (exam: ExamId) => ((await get(bkey(exam))) as CachedBank | undefined) ?? null;
export const saveCachedBank = (exam: ExamId, b: CachedBank) => set(bkey(exam), b);
export const clearCachedBank = (exam: ExamId) => del(bkey(exam));

/** Pull, merge and push the synced blob. Silent when sync is off or offline. */
export async function syncProgress(exam: ExamId, token: string, local: Progress): Promise<Progress> {
    try {
        const r = await fetch('/api/progress', { headers: { authorization: `Bearer ${token}` } });
        if (!r.ok) return local;
        const j = (await r.json()) as { blob: Progress | null; sync: boolean };
        if (!j.sync) return local;
        const merged = mergeProgress(local, j.blob);
        await saveProgress(exam, merged);
        await fetch('/api/progress', { method: 'PUT', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ ...merged, attempts: merged.attempts.slice(-3000) }) });
        return merged;
    } catch {
        return local;
    }
}
