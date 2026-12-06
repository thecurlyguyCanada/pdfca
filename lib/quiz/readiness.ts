/**
 * Readiness report: per-category score on each item's latest attempt, weighted by the blueprint; trend over time;
 * weakest areas; the next 20 questions to do. It describes practice performance only and never predicts a pass.
 */
import type { Attempt, Blueprint, Item } from './types';
import type { SrsState } from './srs';
import { rng, shuffle, allocate } from './rng';

export interface CategoryStat {
    id: string;
    weight: number;
    /** Distinct items answered. */
    seen: number;
    /** Items in the bank for this category. */
    total: number;
    /** 0–1 on each item's latest attempt; null with no data. */
    score: number | null;
    /** Total answers given (including repeats). */
    answers: number;
}

export type ReadinessLevel = 'not-enough-data' | 'building' | 'developing' | 'strong';

export interface Readiness {
    overall: number | null;
    level: ReadinessLevel;
    answered: number;
    categories: CategoryStat[];
    weakest: string[];
    /** Daily accuracy (0–1) on that day's answers, oldest first. */
    trend: { day: string; score: number; n: number }[];
}

const MIN_FOR_LEVEL = 40;
const MIN_PER_CATEGORY = 3;

export function latestByItem(attempts: Attempt[]): Map<string, Attempt> {
    const m = new Map<string, Attempt>();
    for (const a of attempts) { const cur = m.get(a.id); if (!cur || a.t >= cur.t) m.set(a.id, a); }
    return m;
}

export function readiness(attempts: Attempt[], blueprint: Blueprint, items: Pick<Item, 'id' | 'category'>[]): Readiness {
    const latest = latestByItem(attempts);
    const totals = new Map<string, number>();
    for (const it of items) totals.set(it.category, (totals.get(it.category) || 0) + 1);
    const answersByCat = new Map<string, number>();
    for (const a of attempts) answersByCat.set(a.cat, (answersByCat.get(a.cat) || 0) + 1);

    const categories: CategoryStat[] = blueprint.categories.map((c) => {
        let earned = 0; let max = 0; let seen = 0;
        for (const a of latest.values()) if (a.cat === c.id) { earned += a.earned; max += a.max; seen++; }
        return { id: c.id, weight: c.weight, seen, total: totals.get(c.id) || 0, score: max ? earned / max : null, answers: answersByCat.get(c.id) || 0 };
    });

    const withData = categories.filter((c) => c.score !== null);
    const wsum = withData.reduce((s, c) => s + c.weight, 0);
    const overall = wsum ? withData.reduce((s, c) => s + c.weight * (c.score as number), 0) / wsum : null;
    const answered = latest.size;
    // Coverage matters: a high score on two categories is not "strong" across the blueprint.
    const coverage = categories.filter((c) => c.seen >= MIN_PER_CATEGORY).reduce((s, c) => s + c.weight, 0) / Math.max(1, categories.reduce((s, c) => s + c.weight, 0));
    let level: ReadinessLevel = 'not-enough-data';
    if (overall !== null && answered >= MIN_FOR_LEVEL) {
        const weakSpot = categories.some((c) => c.score !== null && c.seen >= MIN_PER_CATEGORY && c.score < 0.5);
        level = overall >= 0.75 && coverage >= 0.95 && !weakSpot ? 'strong' : overall >= 0.6 ? 'developing' : 'building';
    }

    // Weakest: biggest weighted gap among categories with enough data, then untested heavy categories.
    const weakest = [
        ...categories.filter((c) => c.score !== null && c.seen >= MIN_PER_CATEGORY).sort((a, b) => (1 - (b.score as number)) * b.weight - (1 - (a.score as number)) * a.weight),
        ...categories.filter((c) => c.seen < MIN_PER_CATEGORY && c.total > 0).sort((a, b) => b.weight - a.weight),
    ].slice(0, 3).map((c) => c.id);

    const byDay = new Map<string, { e: number; m: number; n: number }>();
    for (const a of attempts) {
        const day = new Date(a.t).toISOString().slice(0, 10);
        const d = byDay.get(day) || { e: 0, m: 0, n: 0 };
        d.e += a.earned; d.m += a.max; d.n++;
        byDay.set(day, d);
    }
    const trend = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-30).map(([day, d]) => ({ day, score: d.m ? d.e / d.m : 0, n: d.n }));

    return { overall, level, answered, categories, weakest, trend };
}

/**
 * The next N items to do: more from weak, heavy categories; unseen first, then missed, then oldest-seen.
 * Case-study items are left to mock exams and case practice.
 */
export function suggestNext(items: Item[], report: Readiness, attempts: Attempt[], srs: SrsState, n = 20, seed = 'next'): Item[] {
    const latest = latestByItem(attempts);
    const pool = items.filter((i) => !i.caseId);
    const need: Record<string, number> = {};
    for (const c of report.categories) {
        const gap = c.score === null ? 0.6 : 1 - c.score;
        need[c.id] = c.weight * (0.15 + gap);
    }
    const caps: Record<string, number> = {};
    for (const it of pool) caps[it.category] = (caps[it.category] || 0) + 1;
    const quota = allocate(Math.min(n, pool.length), need, { caps });
    const rand = rng(`${seed}:${attempts.length}`);
    const out: Item[] = [];
    for (const [cat, k] of Object.entries(quota)) {
        const inCat = shuffle(pool.filter((i) => i.category === cat), rand);
        const rank = (i: Item) => {
            const a = latest.get(i.id);
            if (!a) return 0;
            if (!a.ok || (srs[i.id] && srs[i.id].box >= 1 && srs[i.id].box <= 3)) return 1;
            return 2 + a.t / 1e15;
        };
        inCat.sort((a, b) => rank(a) - rank(b));
        out.push(...inCat.slice(0, k));
    }
    return shuffle(out, rand);
}
