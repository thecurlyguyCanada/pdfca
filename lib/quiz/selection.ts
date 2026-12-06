/**
 * Choosing items: the free diagnostic, practice sets, and timed mock exams (with an adaptive-style difficulty ramp:
 * not any exam owner's CAT algorithm).
 */
import type { Blueprint, CaseStudy, ExamConfig, Item } from './types';
import { allocate, rng, shuffle } from './rng';

const weights = (bp: Blueprint) => Object.fromEntries(bp.categories.map((c) => [c.id, c.weight]));
const capsOf = (items: Item[]) => { const c: Record<string, number> = {}; for (const i of items) c[i.category] = (c[i.category] || 0) + 1; return c; };

/**
 * Free diagnostic: n stand-alone items spread over every category (at least one each when possible), mid
 * difficulty first. Deterministic for a given seed and bank, so everyone gets the same diagnostic.
 */
export function pickDiagnostic(items: Item[], bp: Blueprint, n: number, seed = 'diagnostic-v1'): Item[] {
    const pool = items.filter((i) => !i.caseId);
    const quota = allocate(Math.min(n, pool.length), weights(bp), { min: 1, caps: capsOf(pool) });
    const rand = rng(seed);
    const out: Item[] = [];
    for (const c of bp.categories) {
        const k = quota[c.id] || 0;
        if (!k) continue;
        const inCat = shuffle(pool.filter((i) => i.category === c.id), rand)
            .sort((a, b) => Math.abs(a.difficulty - 2) - Math.abs(b.difficulty - 2) || typeRank(a) - typeRank(b));
        out.push(...inCat.slice(0, k));
    }
    return out;
}
/** Prefer simple item types in the diagnostic; one or two NGN types are fine. */
const typeRank = (i: Item) => (i.type === 'mcq' ? 0 : i.type === 'sata' ? 1 : 2);

export function pickPractice(items: Item[], opts: { category?: string; count: number; exclude?: Set<string>; seed?: string; types?: Item['type'][] }): Item[] {
    const rand = rng(opts.seed ?? String(Date.now()));
    let pool = items.filter((i) => !i.caseId && (!opts.category || i.category === opts.category) && (!opts.types || opts.types.includes(i.type)));
    const fresh = pool.filter((i) => !opts.exclude?.has(i.id));
    if (fresh.length >= opts.count) pool = fresh;
    return shuffle(pool, rand).slice(0, opts.count);
}

export interface MockPlan {
    /** Items per category for the stand-alone part. */
    quota: Record<string, number>;
    /** Case studies included (NCLEX-style exams): their items come as blocks of 6. */
    caseIds: string[];
    total: number;
    adaptive: boolean;
    minutes: number;
    seed: string;
}

export function planMock(items: Item[], cases: CaseStudy[], exam: Pick<ExamConfig, 'mock'>, bp: Blueprint, seed: string): MockPlan {
    const rand = rng(seed);
    const caseIds = shuffle(cases.filter((c) => items.filter((i) => i.caseId === c.id).length >= 6).map((c) => c.id), rand).slice(0, 3);
    const standalone = items.filter((i) => !i.caseId);
    const n = Math.min(exam.mock.items - caseIds.length * 6, standalone.length);
    const quota = allocate(n, weights(bp), { caps: capsOf(standalone) });
    return { quota, caseIds, total: n + caseIds.length * 6, adaptive: exam.mock.adaptive, minutes: exam.mock.minutes, seed };
}

export interface MockState {
    plan: MockPlan;
    /** Item IDs served so far, in order. */
    served: string[];
    /** Correctness of served stand-alone items, in order. */
    results: boolean[];
    /** Current target difficulty (1–3) for the adaptive-style ramp. */
    target: number;
}

export const startMock = (plan: MockPlan): MockState => ({ plan, served: [], results: [], target: 2 });

/** Record an answer; the difficulty target rises after a correct answer and falls after a wrong one. */
export function recordMock(state: MockState, itemId: string, correct: boolean): MockState {
    const target = Math.max(1, Math.min(3, state.target + (correct ? 0.4 : -0.5)));
    return { ...state, results: [...state.results, correct], target: state.plan.adaptive ? target : state.target, served: state.served.includes(itemId) ? state.served : [...state.served, itemId] };
}

/**
 * Next item(s): a whole case study (6 items) is served as a block at roughly 1/4, 1/2 and 3/4 of the exam;
 * otherwise the category furthest behind its quota, at the difficulty closest to the target.
 */
export function nextMockItems(state: MockState, items: Item[]): Item[] {
    const { plan } = state;
    const served = new Set(state.served);
    const done = state.served.length;
    if (done >= plan.total) return [];
    const casesServed = plan.caseIds.filter((c) => items.some((i) => i.caseId === c && served.has(i.id)));
    const nextCase = plan.caseIds.find((c) => !casesServed.includes(c));
    if (nextCase) {
        const slot = Math.round(((casesServed.length + 1) * plan.total) / (plan.caseIds.length + 1));
        if (done >= slot - 3) {
            const order = ['recognize-cues', 'analyze-cues', 'prioritize-hypotheses', 'generate-solutions', 'take-action', 'evaluate-outcomes'];
            return items.filter((i) => i.caseId === nextCase).sort((a, b) => order.indexOf(a.ncjmm || '') - order.indexOf(b.ncjmm || '')).slice(0, 6);
        }
    }
    const servedByCat: Record<string, number> = {};
    for (const id of state.served) { const it = items.find((i) => i.id === id); if (it && !it.caseId) servedByCat[it.category] = (servedByCat[it.category] || 0) + 1; }
    const open = Object.entries(plan.quota).filter(([c, q]) => (servedByCat[c] || 0) < q);
    if (!open.length) {
        return nextCase ? items.filter((i) => i.caseId === nextCase).slice(0, 6) : [];
    }
    // Most behind its share of the exam so far.
    const progress = done / plan.total;
    open.sort(([a, qa], [b, qb]) => ((servedByCat[a] || 0) - qa * progress) - ((servedByCat[b] || 0) - qb * progress));
    const cat = open[0][0];
    const rand = rng(`${plan.seed}:${done}`);
    const cands = shuffle(items.filter((i) => i.category === cat && !i.caseId && !served.has(i.id)), rand);
    if (!cands.length) return [];
    cands.sort((a, b) => Math.abs(a.difficulty - state.target) - Math.abs(b.difficulty - state.target));
    return [cands[0]];
}
