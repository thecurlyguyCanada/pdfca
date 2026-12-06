'use client';
/** Download the question bank for a token holder, in chunks; reuse the IndexedDB copy when the version is unchanged. */
import type { Item } from '@/lib/quiz/types';
import type { ExamId } from '@/lib/packs/catalog';
import { loadCachedBank, saveCachedBank, type CachedBank } from './progress';

export async function fetchBank(exam: ExamId, token: string): Promise<CachedBank | 'unauthorized' | null> {
    const first = await fetch(`/api/bank/${exam}?part=0`, { headers: { authorization: `Bearer ${token}` } });
    if (first.status === 401) return 'unauthorized';
    if (!first.ok) return null;
    const j = await first.json();
    const cached = await loadCachedBank(exam);
    if (cached && cached.version === j.version) { const fresh = { ...cached, fetched: Date.now() }; await saveCachedBank(exam, fresh); return fresh; }
    const items: Item[] = [...j.items];
    for (let p = 1; p < j.parts; p++) {
        const r = await fetch(`/api/bank/${exam}?part=${p}`, { headers: { authorization: `Bearer ${token}` } });
        if (!r.ok) return null;
        items.push(...(await r.json()).items);
    }
    const bank: CachedBank = { version: j.version, items, cases: j.cases, fetched: Date.now() };
    await saveCachedBank(exam, bank);
    return bank;
}
